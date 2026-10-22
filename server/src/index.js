import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { openDb, all, one, run, filters, HttpError } from './db.js';
import { seed } from './seed.js';
import { authenticate, need, hashPassword, checkPassword, createSession, normEmail, normPhone } from './auth.js';
import { verifyPayment, verifyByReference, initCheckout } from './cinetpay.js';
import { admin, UPLOADS_DIR } from './admin.js';
import * as E from './engine.js';

try {
  process.loadEnvFile?.();
} catch {}

const ROOT = fileURLToPath(new URL('..', import.meta.url));
openDb(resolve(ROOT, process.env.DB_PATH || 'data/chakula.db'));
seed();

const { fail, text, toId } = E;
const app = express();
app.use(cors());
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(authenticate);

const roleView = (req) => (req.user?.role === 'waiter' ? 'waiter' : null);
const byCode = (code) => {
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(code)) fail(404, 'Commande introuvable.');
  return one(`SELECT * FROM orders WHERE code = ?`, code) ?? fail(404, 'Commande introuvable.');
};
const cart = (b) => ({ items: b?.items, tableNumber: b?.tableNumber, note: text(b?.note, 300) });

// ── Auth ───────────────────────────────────────────────────
app.post('/auth/login', (req, res) => {
  const id = text(req.body?.identifier, 120, 'Indiquez votre email ou téléphone.');
  const pw = typeof req.body?.password === 'string' ? req.body.password : '';
  const u = id.includes('@')
    ? one(`SELECT * FROM users WHERE email = ?`, normEmail(id))
    : one(`SELECT * FROM users WHERE phone = ?`, normPhone(id));
  // ponytail: pas de limitation de tentatives, ajouter un compteur par identifiant/IP si exposé publiquement
  if (!u || !checkPassword(pw, u.password_hash)) fail(401, 'Identifiant ou mot de passe incorrect.');
  if (!u.active) fail(403, 'Ce compte est désactivé.');
  res.json({ token: createSession(u.id), user: E.userView(u) });
});

app.post('/auth/register', (req, res) => {
  const b = req.body ?? {};
  const name = text(b.name, 80, 'Indiquez votre nom.');
  const email = normEmail(text(b.email, 120));
  const phone = normPhone(text(b.phone, 30));
  if (!email && !phone) fail(400, 'Indiquez un email ou un numéro de téléphone.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Email invalide.');
  if (phone && !/^\+?\d{6,15}$/.test(phone)) fail(400, 'Numéro de téléphone invalide.');
  if (typeof b.password !== 'string' || b.password.length < 6 || b.password.length > 200)
    fail(400, 'Le mot de passe doit contenir au moins 6 caractères.');
  if (email && one(`SELECT 1 FROM users WHERE email = ?`, email)) fail(409, 'Un compte existe déjà avec cet email.');
  if (phone && one(`SELECT 1 FROM users WHERE phone = ?`, phone)) fail(409, 'Un compte existe déjà avec ce numéro.');
  const id = Number(
    run(
      `INSERT INTO users (name, email, phone, role, password_hash, created_at) VALUES (?, ?, ?, 'client', ?, ?)`,
      name, email, phone, hashPassword(b.password), E.now(),
    ).lastInsertRowid,
  );
  res.status(201).json({ token: createSession(id), user: E.userView(one(`SELECT * FROM users WHERE id = ?`, id)) });
});

app.get('/auth/me', need(), (req, res) => res.json(E.userView(req.user)));

app.post('/auth/logout', (req, res) => {
  if (req.token) run(`DELETE FROM sessions WHERE token = ?`, req.token);
  res.status(204).end();
});

app.post('/auth/forgot', (_req, res) => {
  // ponytail: pas d'envoi d'email, brancher un fournisseur SMS/email ici
  res.json({ ok: true });
});

// ── Public ─────────────────────────────────────────────────
app.get('/settings/public', (_req, res) => res.json(E.publicSettings()));

app.get('/categories', (_req, res) => res.json(all(`SELECT id, name, position FROM categories ORDER BY position, id`)));

app.get('/menu', (req, res) => {
  const favs = req.user ? new Set(all(`SELECT item_id FROM favorites WHERE user_id = ?`, req.user.id).map((f) => f.item_id)) : null;
  const items = all(
    `SELECT i.* FROM items i JOIN categories c ON c.id = i.category_id WHERE i.deleted = 0 ORDER BY c.position, i.position, i.id`,
  );
  res.json({
    categories: all(`SELECT id, name, position FROM categories ORDER BY position, id`),
    items: items.map((it) => E.itemView(it, favs ? favs.has(it.id) : undefined)),
  });
});

app.post('/menu/:id/favorite', need(), (req, res) => {
  const id = toId(req.params.id);
  if (!one(`SELECT 1 FROM items WHERE id = ? AND deleted = 0`, id)) fail(404, 'Article introuvable.');
  if (one(`SELECT 1 FROM favorites WHERE user_id = ? AND item_id = ?`, req.user.id, id)) {
    run(`DELETE FROM favorites WHERE user_id = ? AND item_id = ?`, req.user.id, id);
    return res.json({ favorite: false });
  }
  run(`INSERT INTO favorites (user_id, item_id) VALUES (?, ?)`, req.user.id, id);
  res.json({ favorite: true });
});

app.get('/tables', (_req, res) => res.json(E.tablesWithState(true)));

app.get('/tables/qr/:token', (req, res) => {
  const t = E.tablesWithState(true).find((x) => x.qrToken === req.params.token);
  if (!t) fail(404, 'Table inconnue.');
  res.json(t);
});

// ── Commande client (par code secret) ──────────────────────
app.post('/orders', (req, res) => {
  const customer = req.user?.role === 'client' ? req.user : null;
  const id = E.createOrder({ ...cart(req.body), customer });
  res.status(201).json(E.orderView(id));
});

app.get('/orders/by-code/:code', async (req, res) => {
  let o = byCode(req.params.code);
  if (o.status === 'pending_payment') {
    const p = one(`SELECT id FROM payments WHERE order_id = ? AND provider = 'cinetpay' AND status = 'pending' ORDER BY id DESC LIMIT 1`, o.id);
    if (p) {
      await verifyPayment(p.id);
      o = E.orderRow(o.id);
    }
  }
  res.json(E.orderView(o, roleView(req)));
});

app.post('/orders/by-code/:code/pay', async (req, res) => {
  const method = req.body?.method;
  const paymentId = E.startOnlinePayment(byCode(req.params.code).code, method);
  const checkoutUrl = E.cinetpayConfigured() ? await initCheckout(paymentId, method) : null;
  res.status(201).json({ paymentId, checkoutUrl });
});

app.post('/orders/by-code/:code/table', (req, res) => {
  const o = byCode(req.params.code);
  E.changeTable(o.id, req.body?.tableNumber, req.user?.role === 'client' ? req.user : null);
  res.json(E.orderView(o.id, roleView(req)));
});

app.get('/orders/by-code/:code/invoice', (req, res) => {
  const o = byCode(req.params.code);
  const inv = one(`${E.INVOICE_SELECT} WHERE i.order_id = ?`, o.id) ?? fail(404, 'La facture est disponible après le paiement.');
  res.json(E.invoiceDoc(inv));
});

app.get('/me/orders', need(), (req, res) => {
  const rows = all(`SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC, id DESC LIMIT 100`, req.user.id);
  res.json(rows.map((o) => E.orderView(o)));
});

// ── Paiements en ligne ─────────────────────────────────────
const onlinePayment = (id) => {
  const p = one(`SELECT * FROM payments WHERE id = ?`, toId(id)) ?? fail(404, 'Paiement introuvable.');
  if (p.provider !== 'cinetpay') fail(409, "Ce paiement n'est pas un paiement en ligne.");
  return p;
};

app.post('/payments/:id/simulate', (req, res) => {
  if (E.cinetpayConfigured()) fail(403, 'Simulation désactivée : CinetPay est configuré.');
  const p = onlinePayment(req.params.id);
  const outcome = req.body?.outcome;
  if (outcome !== 'success' && outcome !== 'failed') fail(400, 'Résultat de simulation invalide.');
  if (p.status !== 'pending') fail(409, "Ce paiement n'est plus en attente.");
  if (outcome === 'success') E.confirmPayment(p.id);
  else E.failPayment(p.id, 'failed');
  res.json(E.orderView(p.order_id));
});

app.post('/payments/:id/cancel', (req, res) => {
  const p = onlinePayment(req.params.id);
  E.failPayment(p.id, 'cancelled');
  res.json(E.orderView(p.order_id));
});

// Webhook CinetPay (form-urlencoded). On revérifie toujours via l'API avant de confirmer.
app.post('/payments/cinetpay/notify', express.urlencoded({ extended: false }), async (req, res) => {
  await verifyByReference(req.body?.cpm_trans_id);
  res.status(200).end();
});
app.get('/payments/cinetpay/notify', (_req, res) => res.status(200).end());

app.all('/payments/cinetpay/return', (_req, res) => {
  res.type('html').send(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paiement</title></head><body style="font-family:system-ui,sans-serif;background:#f7f2ea;color:#1c1917;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center">
<div><h1 style="font-weight:600">Merci !</h1><p>Vous pouvez revenir à l'application pour suivre votre commande.</p></div></body></html>`);
});

// ── Personnel (serveur | admin) ────────────────────────────
const staff = need('waiter', 'admin');
const STATUSES = ['pending_payment', 'received', 'preparing', 'ready', 'served', 'cancelled'];

app.get('/orders', staff, (req, res) => {
  const q = req.query;
  const f = filters();
  if (q.status) {
    if (!STATUSES.includes(q.status)) fail(400, 'Statut invalide.');
    f.add('o.status = ?', q.status);
  }
  if (q.paid === 'true') f.add('o.paid_at IS NOT NULL');
  if (q.paid === 'false') f.add('o.paid_at IS NULL');
  if (q.status !== 'pending_payment' && q.paid !== 'false') f.add(`o.status != 'pending_payment'`);
  if (q.q) {
    const s = text(q.q, 80);
    const t = /^table\s*(\d+)$/i.exec(s);
    const n = /^#?\s*(\d+)$/.exec(s);
    if (t) f.add('o.table_number = ?', Number(t[1]));
    else if (n) f.add('(o.number = ? OR o.table_number = ?)', Number(n[1]), Number(n[1]));
    else f.add('(o.customer_name LIKE ? OR o.customer_phone LIKE ?)', `%${s}%`, `%${s}%`);
  }
  if (q.date) {
    const d = E.parseDay(q.date);
    f.add('o.created_at >= ? AND o.created_at < ?', E.dayStart(d), E.dayStart(d, 1));
  }
  if (q.tableNumber) f.add('o.table_number = ?', toId(q.tableNumber));
  if (q.waiterId) f.add('o.waiter_id = ?', toId(q.waiterId));
  if (q.method)
    f.add(`EXISTS (SELECT 1 FROM payments py WHERE py.order_id = o.id AND py.method = ? AND py.status IN ('success','refunded'))`, String(q.method));
  if (q.source) {
    if (q.source !== 'client' && q.source !== 'assisted') fail(400, 'Origine invalide.');
    f.add('o.source = ?', q.source);
  }
  const rows = all(`SELECT o.* FROM orders o ${f.sql} ORDER BY o.created_at DESC, o.id DESC LIMIT 200`, ...f.params);
  res.json(rows.map((o) => E.orderView(o, roleView(req))));
});

app.post('/orders/assisted', staff, (req, res) => {
  const b = req.body ?? {};
  const id = E.createAssistedOrder(
    {
      ...cart(b),
      customerName: text(b.customerName, 80),
      customerPhone: normPhone(text(b.customerPhone, 30)),
      payment: b.payment,
    },
    req.user,
  );
  res.status(201).json(E.orderView(id, roleView(req)));
});

app.post('/orders/scan', staff, (req, res) => {
  if (typeof req.body?.payload !== 'string' || req.body.payload.length > 500) fail(400, 'Contenu du QR invalide.');
  res.json(E.scanOrder(req.body.payload, roleView(req)));
});

app.get('/orders/:id', staff, (req, res) => res.json(E.orderView(E.orderRow(toId(req.params.id)), roleView(req))));

app.post('/orders/:id/items', staff, (req, res) => {
  const id = E.addItems(toId(req.params.id), { items: req.body?.items, payment: req.body?.payment }, req.user);
  res.json(E.orderView(id, roleView(req)));
});

app.post('/orders/:id/table', staff, (req, res) => {
  const id = E.changeTable(toId(req.params.id), req.body?.tableNumber, req.user);
  res.json(E.orderView(id, roleView(req)));
});

// ponytail: waiterCanServeWithoutQr n'est pas vérifiable ici (scan et service sont deux appels) ; appliqué côté app
app.post('/orders/:id/serve', staff, (req, res) => {
  const id = E.serveOrder(toId(req.params.id), req.user);
  res.json(E.orderView(id, roleView(req)));
});

// ponytail: allowCancelBeforePreparation sans effet tant qu'il n'existe pas d'annulation côté client
app.post('/orders/:id/cancel', staff, (req, res) => {
  if (req.user.role === 'waiter' && !E.getSettings().rules.waiterCanCancel)
    fail(403, "Vous n'êtes pas autorisé à annuler une commande. Demandez à un administrateur.");
  const id = E.cancelOrder(toId(req.params.id), req.body?.reason, req.user);
  res.json(E.orderView(id, roleView(req)));
});

app.get('/notifications', need('waiter', 'kitchen', 'admin'), (req, res) => {
  let since = null;
  if (req.query.since) {
    const t = Date.parse(String(req.query.since));
    if (Number.isNaN(t)) fail(400, 'Paramètre « since » invalide.');
    since = new Date(t).toISOString();
  }
  res.json(E.listNotifications(req.user.role, since));
});

// ── Cuisine (cuisine | admin) ──────────────────────────────
const kitchen = express.Router();
kitchen.use(need('kitchen', 'admin'));

const kitchenRow = (id) => {
  const o = E.orderRow(toId(id));
  if (!o.paid_at || !['received', 'preparing', 'ready'].includes(o.status)) fail(404, "Cette commande n'est plus en cuisine.");
  return o;
};

kitchen.get('/orders', (_req, res) => {
  const since = new Date(Date.now() - 30 * 60000).toISOString();
  const rows = all(
    `SELECT * FROM orders WHERE paid_at IS NOT NULL AND (status IN ('received','preparing') OR (status = 'ready' AND ready_at > ?))
     ORDER BY paid_at, id`,
    since,
  );
  res.json(rows.map(E.kitchenView));
});
kitchen.get('/orders/:id', (req, res) => res.json(E.kitchenView(kitchenRow(req.params.id))));
kitchen.post('/orders/:id/start', (req, res) => res.json(E.kitchenView(E.startOrder(toId(req.params.id), req.user))));
kitchen.post('/orders/:id/ready', (req, res) => res.json(E.kitchenView(E.readyOrder(toId(req.params.id), req.user))));
kitchen.post('/orders/:id/items/:itemId/issue', (req, res) => {
  const id = E.reportIssue(toId(req.params.id), toId(req.params.itemId), req.body?.message, req.user);
  res.json(E.kitchenView(id));
});
kitchen.get('/stats', (_req, res) => {
  const rows = all(`SELECT started_at, ready_at FROM orders WHERE ready_at >= ?`, E.dayStart());
  res.json({ avgPrepMinutes: E.avgMinutes(rows, 'started_at', 'ready_at') });
});

app.use('/kitchen', kitchen);
app.use('/admin', need('admin'), admin);

// ── Erreurs ────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: 'Route introuvable.' }));

app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Corps de requête JSON invalide.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Requête trop volumineuse.' });
  if (/UNIQUE constraint failed/.test(err.message ?? '')) return res.status(409).json({ error: 'Cette valeur est déjà utilisée.' });
  console.error(err);
  res.status(500).json({ error: 'Erreur interne du serveur.' });
});

const PORT = Number(process.env.PORT) || 4000;
app.listen(PORT, () => console.log(`ChakulaFlow API sur ${E.publicUrl()} (port ${PORT})`));
