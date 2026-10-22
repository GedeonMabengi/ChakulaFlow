import express from 'express';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { all, one, run, tx, filters } from './db.js';
import { hashPassword, normEmail, normPhone } from './auth.js';
import * as E from './engine.js';

const { fail, text, toId } = E;
export const UPLOADS_DIR = fileURLToPath(new URL('../uploads', import.meta.url));
export const admin = express.Router();

const ACTIVE = `('pending_payment','received','preparing','ready')`;
const isInt = (v, min = 0, max = 1e9) => Number.isInteger(v) && v >= min && v <= max;
const qBool = (v) => (v === 'true' ? true : v === 'false' ? false : undefined);
/** Filtres `from` / `to` (AAAA-MM-JJ, bornes incluses, jour local) sur `col`. */
function dateFilters(q, col) {
  const f = filters();
  if (q.from) f.add(`${col} >= ?`, E.dayStart(E.parseDay(q.from)));
  if (q.to) f.add(`${col} < ?`, E.dayStart(E.parseDay(q.to), 1));
  return f;
}

// ── Dashboard ──────────────────────────────────────────────
function topItems(fromIso, toIso = '9999') {
  return all(
    `SELECT oi.item_id AS itemId, oi.name, SUM(oi.quantity) AS quantity, SUM(oi.total) AS revenue
     FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE o.paid_at >= ? AND o.paid_at < ? AND o.status != 'cancelled'
     GROUP BY oi.item_id ORDER BY quantity DESC, revenue DESC`,
    fromIso, toIso,
  );
}

admin.get('/dashboard', (_req, res) => {
  const today = E.dayStart();
  const revenue = (from) =>
    one(`SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE paid_at >= ? AND status != 'cancelled'`, from).s;
  const counts = { pending_payment: 0, received: 0, preparing: 0, ready: 0, served: 0, cancelled: 0 };
  for (const r of all(`SELECT status, COUNT(*) AS n FROM orders WHERE created_at >= ? GROUP BY status`, today)) counts[r.status] = r.n;
  const items = all(`SELECT * FROM items WHERE deleted = 0 ORDER BY name`);
  res.json({
    revenueToday: revenue(today),
    revenueWeek: revenue(E.dayStart(new Date(), -6)),
    ordersToday: one(`SELECT COUNT(*) AS n FROM orders WHERE created_at >= ? AND paid_at IS NOT NULL`, today).n,
    counts,
    lowStock: items.filter((i) => i.stock > 0 && i.stock <= i.alert_threshold).map((i) => E.itemView(i)),
    outOfStock: items.filter((i) => i.stock <= 0).map((i) => E.itemView(i)),
    avgPrepMinutes: E.avgMinutes(all(`SELECT started_at, ready_at FROM orders WHERE ready_at >= ?`, today), 'started_at', 'ready_at'),
    topItems: topItems(today).slice(0, 5),
  });
});

// ── Articles ───────────────────────────────────────────────
const itemOr404 = (id) => one(`SELECT * FROM items WHERE id = ? AND deleted = 0`, toId(id)) ?? fail(404, 'Article introuvable.');

/** Valide un article complet (création) ou partiel (modification). */
function itemFields(b, partial) {
  const f = {};
  const has = (k) => b[k] !== undefined;
  if (!partial || has('name')) f.name = text(b.name, 100, "Le nom de l'article est obligatoire.");
  if (!partial || has('categoryId')) {
    if (!Number.isInteger(b.categoryId) || !one(`SELECT 1 FROM categories WHERE id = ?`, b.categoryId)) fail(400, 'Catégorie inconnue.');
    f.category_id = b.categoryId;
  }
  if (!partial || has('price')) {
    if (!isInt(b.price)) fail(400, 'Le prix doit être un entier positif (en centimes).');
    f.price = b.price;
  }
  if (has('description')) f.description = text(b.description, 500) ?? '';
  if (has('promoPrice')) {
    if (b.promoPrice !== null && !isInt(b.promoPrice)) fail(400, 'Prix promotionnel invalide.');
    f.promo_price = b.promoPrice;
  }
  if (has('imageUrl')) f.image_url = text(b.imageUrl, 500);
  if (has('available')) {
    if (typeof b.available !== 'boolean') fail(400, 'Disponibilité invalide.');
    f.available = b.available ? 1 : 0;
  }
  if (has('stock')) {
    if (!isInt(b.stock, -1e6)) fail(400, 'Stock invalide.');
    f.stock = b.stock;
  }
  if (has('alertThreshold')) {
    if (!isInt(b.alertThreshold)) fail(400, "Seuil d'alerte invalide.");
    f.alert_threshold = b.alertThreshold;
  }
  if (has('prepMinutes')) {
    if (b.prepMinutes !== null && !isInt(b.prepMinutes, 0, 600)) fail(400, 'Temps de préparation invalide.');
    f.prep_minutes = b.prepMinutes;
  }
  if (has('position')) {
    if (!isInt(b.position)) fail(400, 'Position invalide.');
    f.position = b.position;
  }
  return f;
}

admin.get('/items', (req, res) => {
  const q = req.query;
  const f = filters();
  f.add('deleted = 0');
  if (q.q) f.add('name LIKE ?', `%${text(q.q, 80)}%`);
  if (q.categoryId) f.add('category_id = ?', toId(q.categoryId));
  if (qBool(q.available) !== undefined) f.add('available = ?', qBool(q.available) ? 1 : 0);
  if (qBool(q.lowStock)) f.add('stock <= alert_threshold');
  res.json(all(`SELECT * FROM items ${f.sql} ORDER BY category_id, position, id`, ...f.params).map((i) => E.itemView(i)));
});

admin.get('/items/:id', (req, res) => res.json(E.itemView(itemOr404(req.params.id))));

admin.post('/items', (req, res) => {
  const f = itemFields(req.body ?? {}, false);
  const stock = f.stock ?? 0;
  const position = f.position ?? one(`SELECT COALESCE(MAX(position), -1) + 1 AS p FROM items WHERE category_id = ?`, f.category_id).p;
  const id = tx(() => {
    const id = Number(
      run(
        `INSERT INTO items (category_id, name, description, price, promo_price, image_url, available, stock, alert_threshold, prep_minutes, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        f.category_id, f.name, f.description ?? '', f.price, f.promo_price ?? null, f.image_url ?? null, f.available ?? 1,
        f.alert_threshold ?? 5, f.prep_minutes ?? null, position,
      ).lastInsertRowid,
    );
    if (stock) E.moveStock(id, stock, 'restock', { reason: 'Stock initial', actor: req.user });
    return id;
  });
  res.status(201).json(E.itemView(one(`SELECT * FROM items WHERE id = ?`, id)));
});

admin.patch('/items/:id', (req, res) => {
  const it = itemOr404(req.params.id);
  const { stock, ...f } = itemFields(req.body ?? {}, true);
  tx(() => {
    const keys = Object.keys(f);
    if (keys.length) run(`UPDATE items SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...Object.values(f), it.id);
    // Toute modification de stock laisse une trace.
    if (stock !== undefined && stock !== it.stock)
      E.moveStock(it.id, stock - it.stock, 'adjustment', { reason: 'Modification de la fiche article', actor: req.user });
  });
  res.json(E.itemView(one(`SELECT * FROM items WHERE id = ?`, it.id)));
});

admin.delete('/items/:id', (req, res) => {
  const it = itemOr404(req.params.id);
  const used =
    one(`SELECT 1 FROM order_items WHERE item_id = ? LIMIT 1`, it.id) || one(`SELECT 1 FROM stock_movements WHERE item_id = ? LIMIT 1`, it.id);
  tx(() => {
    if (used) run(`UPDATE items SET deleted = 1, available = 0 WHERE id = ?`, it.id); // l'historique garde son article
    else run(`DELETE FROM items WHERE id = ?`, it.id);
    run(`DELETE FROM favorites WHERE item_id = ?`, it.id);
  });
  res.status(204).end();
});

const MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const looksLike = {
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  webp: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
};

admin.post('/uploads', (req, res) => {
  const ext = MIME[req.body?.mime];
  if (!ext) fail(400, 'Format non pris en charge (JPEG, PNG ou WebP).');
  if (typeof req.body.data !== 'string') fail(400, 'Image manquante.');
  const buf = Buffer.from(req.body.data, 'base64');
  if (!buf.length || !looksLike[ext](buf)) fail(400, 'Image invalide.');
  if (buf.length > 5 * 1024 * 1024) fail(413, 'Image trop lourde (5 Mo maximum).');
  mkdirSync(UPLOADS_DIR, { recursive: true });
  const name = `${randomBytes(12).toString('hex')}.${ext}`;
  writeFileSync(join(UPLOADS_DIR, name), buf);
  res.status(201).json({ url: `${E.publicUrl()}/uploads/${name}` });
});

// ── Catégories ─────────────────────────────────────────────
const categories = () => all(`SELECT id, name, position FROM categories ORDER BY position, id`);
const categoryOr404 = (id) => one(`SELECT id, name, position FROM categories WHERE id = ?`, toId(id)) ?? fail(404, 'Catégorie introuvable.');
const categoryName = (b, exceptId = 0) => {
  const name = text(b?.name, 60, 'Le nom de la catégorie est obligatoire.');
  if (one(`SELECT 1 FROM categories WHERE name = ? AND id != ?`, name, exceptId)) fail(409, 'Cette catégorie existe déjà.');
  return name;
};

admin.post('/categories', (req, res) => {
  const name = categoryName(req.body);
  const pos = one(`SELECT COALESCE(MAX(position), -1) + 1 AS p FROM categories`).p;
  const id = run(`INSERT INTO categories (name, position) VALUES (?, ?)`, name, pos).lastInsertRowid;
  res.status(201).json(categoryOr404(id));
});

admin.patch('/categories/:id', (req, res) => {
  const c = categoryOr404(req.params.id);
  run(`UPDATE categories SET name = ? WHERE id = ?`, categoryName(req.body, c.id), c.id);
  res.json(categoryOr404(c.id));
});

admin.delete('/categories/:id', (req, res) => {
  const c = categoryOr404(req.params.id);
  if (one(`SELECT 1 FROM items WHERE category_id = ? AND deleted = 0`, c.id)) fail(409, 'Cette catégorie contient des articles.');
  run(`DELETE FROM categories WHERE id = ?`, c.id);
  res.status(204).end();
});

admin.post('/categories/reorder', (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || !ids.every((x) => Number.isInteger(x)) || new Set(ids).size !== ids.length) fail(400, 'Liste de catégories invalide.');
  tx(() => {
    ids.forEach((id, i) => {
      if (!run(`UPDATE categories SET position = ? WHERE id = ?`, i, id).changes) fail(404, 'Catégorie introuvable.');
    });
  });
  res.json(categories());
});

// ── Stock ──────────────────────────────────────────────────
admin.post('/stock/:id/adjust', (req, res) => {
  const it = itemOr404(req.params.id);
  const { delta, type } = req.body ?? {};
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100000) fail(400, 'Quantité invalide.');
  if (!['restock', 'adjustment', 'loss'].includes(type)) fail(400, 'Type de mouvement invalide.');
  if (type === 'restock' && delta < 0) fail(400, 'Un réapprovisionnement doit être positif.');
  if (type === 'loss' && delta > 0) fail(400, 'Une perte doit être négative.');
  if (delta < 0 && it.stock + delta < 0) fail(409, `Stock insuffisant : il reste ${it.stock} ${it.name}.`);
  tx(() => E.moveStock(it.id, delta, type, { reason: text(req.body.reason, 200), actor: req.user }));
  res.json(E.itemView(one(`SELECT * FROM items WHERE id = ?`, it.id)));
});

admin.get('/stock/movements', (req, res) => {
  const q = req.query;
  const f = dateFilters(q, 'm.created_at');
  if (q.itemId) f.add('m.item_id = ?', toId(q.itemId));
  if (q.type) f.add('m.type = ?', String(q.type));
  const rows = all(
    `SELECT m.*, i.name AS item_name, o.number AS order_number FROM stock_movements m
     JOIN items i ON i.id = m.item_id LEFT JOIN orders o ON o.id = m.order_id
     ${f.sql} ORDER BY m.created_at DESC, m.id DESC LIMIT 500`,
    ...f.params,
  );
  res.json(
    rows.map((m) => ({
      id: m.id,
      itemId: m.item_id,
      itemName: m.item_name,
      delta: m.delta,
      type: m.type,
      reason: m.reason,
      userName: m.user_name,
      orderNumber: m.order_number ?? null,
      createdAt: m.created_at,
    })),
  );
});

// ── Utilisateurs ───────────────────────────────────────────
const ROLES = ['client', 'waiter', 'kitchen', 'admin'];
const userOr404 = (id) => one(`SELECT * FROM users WHERE id = ?`, toId(id)) ?? fail(404, 'Utilisateur introuvable.');

function contact(b, exceptId = 0) {
  const f = {};
  if (b.email !== undefined) {
    f.email = normEmail(text(b.email, 120));
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) fail(400, 'Email invalide.');
    if (f.email && one(`SELECT 1 FROM users WHERE email = ? AND id != ?`, f.email, exceptId)) fail(409, 'Cet email est déjà utilisé.');
  }
  if (b.phone !== undefined) {
    f.phone = normPhone(text(b.phone, 30));
    if (f.phone && !/^\+?\d{6,15}$/.test(f.phone)) fail(400, 'Numéro de téléphone invalide.');
    if (f.phone && one(`SELECT 1 FROM users WHERE phone = ? AND id != ?`, f.phone, exceptId)) fail(409, 'Ce numéro est déjà utilisé.');
  }
  return f;
}

admin.get('/users', (req, res) => {
  const f = filters();
  if (req.query.role) {
    if (!ROLES.includes(req.query.role)) fail(400, 'Rôle invalide.');
    f.add('role = ?', req.query.role);
  }
  if (req.query.q) {
    const s = `%${text(req.query.q, 80)}%`;
    f.add('(name LIKE ? OR email LIKE ? OR phone LIKE ?)', s, s, s);
  }
  res.json(all(`SELECT * FROM users ${f.sql} ORDER BY name`, ...f.params).map(E.userView));
});

admin.post('/users', (req, res) => {
  const b = req.body ?? {};
  const name = text(b.name, 80, 'Le nom est obligatoire.');
  const { email = null, phone = null } = contact(b);
  if (!email && !phone) fail(400, 'Indiquez un email ou un numéro de téléphone.');
  if (!ROLES.includes(b.role)) fail(400, 'Rôle invalide.');
  if (typeof b.password !== 'string' || b.password.length < 6 || b.password.length > 200)
    fail(400, 'Le mot de passe doit contenir au moins 6 caractères.');
  const id = run(
    `INSERT INTO users (name, email, phone, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    name, email, phone, b.role, hashPassword(b.password), E.now(),
  ).lastInsertRowid;
  res.status(201).json(E.userView(userOr404(id)));
});

admin.patch('/users/:id', (req, res) => {
  const u = userOr404(req.params.id);
  const b = req.body ?? {};
  const f = contact(b, u.id);
  if (b.name !== undefined) f.name = text(b.name, 80, 'Le nom est obligatoire.');
  if (b.role !== undefined) {
    if (!ROLES.includes(b.role)) fail(400, 'Rôle invalide.');
    if (u.id === req.user.id && b.role !== 'admin') fail(409, 'Vous ne pouvez pas retirer votre propre rôle administrateur.');
    f.role = b.role;
  }
  if (b.active !== undefined) {
    if (typeof b.active !== 'boolean') fail(400, 'Statut invalide.');
    if (u.id === req.user.id && !b.active) fail(409, 'Vous ne pouvez pas désactiver votre propre compte.');
    f.active = b.active ? 1 : 0;
  }
  const next = { ...u, ...f };
  if (!next.email && !next.phone) fail(400, 'Indiquez un email ou un numéro de téléphone.');
  tx(() => {
    const keys = Object.keys(f);
    if (keys.length) run(`UPDATE users SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...Object.values(f), u.id);
    if (f.active === 0) run(`DELETE FROM sessions WHERE user_id = ?`, u.id);
  });
  res.json(E.userView(userOr404(u.id)));
});

admin.delete('/users/:id', (req, res) => {
  const u = userOr404(req.params.id);
  if (u.id === req.user.id) fail(409, 'Vous ne pouvez pas supprimer votre propre compte.');
  if (one(`SELECT 1 FROM orders WHERE customer_id = ? OR waiter_id = ? LIMIT 1`, u.id, u.id))
    fail(409, 'Cet utilisateur a un historique de commandes : désactivez-le plutôt.');
  tx(() => {
    run(`DELETE FROM sessions WHERE user_id = ?`, u.id);
    run(`DELETE FROM favorites WHERE user_id = ?`, u.id);
    run(`DELETE FROM users WHERE id = ?`, u.id);
  });
  res.status(204).end();
});

admin.post('/users/:id/reset-password', (req, res) => {
  const u = userOr404(req.params.id);
  const temporaryPassword = E.randomCode(8, 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789');
  tx(() => {
    run(`UPDATE users SET password_hash = ? WHERE id = ?`, hashPassword(temporaryPassword), u.id);
    run(`DELETE FROM sessions WHERE user_id = ?`, u.id);
  });
  res.json({ temporaryPassword });
});

// ── Tables ─────────────────────────────────────────────────
const tableView = (id) => E.tablesWithState(false).find((t) => t.id === id) ?? fail(404, 'Table introuvable.');
const tableOr404 = (id) => one(`SELECT * FROM dining_tables WHERE id = ?`, toId(id)) ?? fail(404, 'Table introuvable.');
const hasActiveOrders = (n) => one(`SELECT 1 FROM orders WHERE table_number = ? AND status IN ${ACTIVE} LIMIT 1`, n);
const tableNumber = (n, exceptId = 0) => {
  if (!isInt(n, 1, 9999)) fail(400, 'Numéro de table invalide.');
  if (one(`SELECT 1 FROM dining_tables WHERE number = ? AND id != ?`, n, exceptId)) fail(409, `La table ${n} existe déjà.`);
  return n;
};

admin.get('/tables', (_req, res) => res.json(E.tablesWithState(false)));

admin.post('/tables', (req, res) => {
  const n = tableNumber(req.body?.number);
  const id = Number(run(`INSERT INTO dining_tables (number, qr_token) VALUES (?, ?)`, n, E.randomToken(16)).lastInsertRowid);
  res.status(201).json(tableView(id));
});

admin.patch('/tables/:id', (req, res) => {
  const t = tableOr404(req.params.id);
  const b = req.body ?? {};
  const f = {};
  if (b.number !== undefined && b.number !== t.number) f.number = tableNumber(b.number, t.id);
  if (b.active !== undefined) {
    if (typeof b.active !== 'boolean') fail(400, 'Statut invalide.');
    f.active = b.active ? 1 : 0;
  }
  if ((f.number !== undefined || f.active === 0) && hasActiveOrders(t.number))
    fail(409, 'Des commandes en cours utilisent cette table.');
  const keys = Object.keys(f);
  if (keys.length) run(`UPDATE dining_tables SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...Object.values(f), t.id);
  res.json(tableView(t.id));
});

admin.delete('/tables/:id', (req, res) => {
  const t = tableOr404(req.params.id);
  if (hasActiveOrders(t.number)) fail(409, 'Des commandes en cours utilisent cette table.');
  run(`DELETE FROM dining_tables WHERE id = ?`, t.id);
  res.status(204).end();
});

admin.post('/tables/:id/qr', (req, res) => {
  const t = tableOr404(req.params.id);
  run(`UPDATE dining_tables SET qr_token = ? WHERE id = ?`, E.randomToken(16), t.id);
  res.json(tableView(t.id));
});

// ── Paiements & factures ───────────────────────────────────
const PAYMENT_SELECT = `SELECT p.*, o.number AS order_number FROM payments p JOIN orders o ON o.id = p.order_id`;

admin.get('/payments', (req, res) => {
  const q = req.query;
  const f = dateFilters(q, 'p.created_at');
  if (q.status) f.add('p.status = ?', String(q.status));
  if (q.method) f.add('p.method = ?', String(q.method));
  if (q.q) {
    const s = text(q.q, 80).replace(/^#/, '');
    f.add('(p.reference LIKE ? OR CAST(o.number AS TEXT) = ?)', `%${s}%`, s);
  }
  const rows = all(`${PAYMENT_SELECT} ${f.sql} ORDER BY p.created_at DESC, p.id DESC LIMIT 500`, ...f.params);
  res.json(rows.map(E.paymentView));
});

admin.post('/payments/:id/refund', (req, res) => {
  const pay = one(`${PAYMENT_SELECT} WHERE p.id = ?`, toId(req.params.id)) ?? fail(404, 'Paiement introuvable.');
  if (pay.status !== 'success') fail(409, 'Seul un paiement réussi peut être remboursé.');
  // ponytail: CinetPay -> on marque seulement `refunded`, le remboursement réel se fait dans le back-office CinetPay
  run(`UPDATE payments SET status = 'refunded' WHERE id = ?`, pay.id);
  res.json(E.paymentView({ ...pay, status: 'refunded' }));
});

admin.get('/invoices', (req, res) => {
  const q = req.query;
  const f = dateFilters(q, 'i.created_at');
  if (q.q) {
    const s = text(q.q, 80).replace(/^#/, '');
    f.add('(i.number LIKE ? OR CAST(o.number AS TEXT) = ? OR o.customer_name LIKE ?)', `%${s}%`, s, `%${s}%`);
  }
  const rows = all(`${E.INVOICE_SELECT} ${f.sql} ORDER BY i.created_at DESC, i.id DESC LIMIT 500`, ...f.params);
  res.json(rows.map(E.invoiceView));
});

admin.get('/invoices/:id', (req, res) => {
  const inv = one(`${E.INVOICE_SELECT} WHERE i.id = ?`, toId(req.params.id)) ?? fail(404, 'Facture introuvable.');
  res.json(E.invoiceDoc(inv));
});

// ── Rapports ───────────────────────────────────────────────
admin.get('/reports', (req, res) => {
  const period = req.query.period ?? 'week';
  const days = { day: 1, week: 7, month: 30 }[period] ?? fail(400, 'Période invalide (day, week ou month).');
  const from = E.dayStart(new Date(), -(days - 1));
  const lateMinutes = E.getSettings().rules.lateMinutes;

  const paid = all(`SELECT * FROM orders WHERE paid_at >= ? AND status != 'cancelled'`, from);
  const byDay = new Map();
  for (let i = days - 1; i >= 0; i--) byDay.set(E.localDate(E.dayStart(new Date(), -i)), { revenue: 0, orders: 0 });
  for (const o of paid) {
    const d = byDay.get(E.localDate(o.paid_at));
    if (!d) continue;
    d.revenue += o.total;
    d.orders++;
  }
  const revenue = paid.reduce((s, o) => s + o.total, 0);

  const sold = new Map(topItems(from).map((t) => [t.itemId, t]));
  const allItems = all(`SELECT i.id, i.name, c.name AS category FROM items i LEFT JOIN categories c ON c.id = i.category_id WHERE i.deleted = 0`);
  const perItem = allItems.map((i) => sold.get(i.id) ?? { itemId: i.id, name: i.name, quantity: 0, revenue: 0 });
  const cats = new Map();
  for (const i of allItems) {
    const s = sold.get(i.id);
    if (!s) continue;
    const c = cats.get(i.category) ?? { name: i.category ?? 'Sans catégorie', quantity: 0, revenue: 0 };
    c.quantity += s.quantity;
    c.revenue += s.revenue;
    cats.set(i.category, c);
  }

  const served = all(`SELECT ready_at, served_at FROM orders WHERE served_at >= ?`, from);
  const prepared = all(`SELECT started_at, ready_at FROM orders WHERE ready_at >= ?`, from);
  const moves = (types) =>
    all(
      `SELECT i.name, -SUM(m.delta) AS quantity FROM stock_movements m JOIN items i ON i.id = m.item_id
       WHERE m.created_at >= ? AND m.type IN (${types}) GROUP BY m.item_id HAVING quantity > 0 ORDER BY quantity DESC`,
      from,
    );
  const consumption = moves(`'order','cancel'`);

  res.json({
    period,
    sales: [...byDay].map(([date, v]) => ({ date, ...v })),
    revenue,
    orders: paid.length,
    avgBasket: paid.length ? Math.round(revenue / paid.length) : 0,
    topItems: perItem.filter((t) => t.quantity > 0).sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 5),
    flopItems: [...perItem].sort((a, b) => a.quantity - b.quantity || a.revenue - b.revenue).slice(0, 5),
    topCategories: [...cats.values()].sort((a, b) => b.revenue - a.revenue),
    avgPrepMinutes: E.avgMinutes(prepared, 'started_at', 'ready_at'),
    avgServeMinutes: E.avgMinutes(served, 'ready_at', 'served_at'),
    cancelled: one(`SELECT COUNT(*) AS n FROM orders WHERE cancelled_at >= ?`, from).n,
    late: served.filter((o) => o.ready_at && Date.parse(o.served_at) - Date.parse(o.ready_at) > lateMinutes * 60000).length,
    stock: {
      consumption,
      losses: moves(`'loss'`),
      outOfStock: one(`SELECT COUNT(*) AS n FROM items WHERE deleted = 0 AND stock <= 0`).n,
      highRotation: consumption.slice(0, 5),
    },
  });
});

// ── Paramètres ─────────────────────────────────────────────
admin.get('/settings', (_req, res) => res.json(E.getSettings()));

admin.patch('/settings', (req, res) => {
  const b = req.body ?? {};
  const s = E.getSettings();
  const str = (k, max, required) => {
    if (b[k] !== undefined) s[k] = text(b[k], max, required) ?? '';
  };
  str('restaurantName', 80, 'Le nom du restaurant est obligatoire.');
  str('currency', 8, 'Le symbole de devise est obligatoire.');
  str('address', 200);
  str('phone', 40);
  str('email', 120);
  str('hours', 200);
  if (b.logoUrl !== undefined) s.logoUrl = text(b.logoUrl, 500);
  if (b.currencyCode !== undefined) {
    if (!/^[A-Z]{3}$/.test(b.currencyCode)) fail(400, 'Code devise invalide (ex. USD, CDF, XOF).');
    s.currencyCode = b.currencyCode;
  }
  if (b.vatRate !== undefined) {
    if (typeof b.vatRate !== 'number' || !(b.vatRate >= 0 && b.vatRate <= 1)) fail(400, 'Taux de TVA invalide (entre 0 et 1).');
    s.vatRate = b.vatRate;
  }
  const bools = (k) => {
    if (b[k] === undefined) return;
    if (typeof b[k] !== 'object' || b[k] === null) fail(400, `Paramètre « ${k} » invalide.`);
    for (const [key, v] of Object.entries(b[k])) {
      if (!(key in s[k])) continue;
      if (key === 'lateMinutes') {
        if (!isInt(v, 1, 240)) fail(400, 'Délai de retard invalide (1 à 240 min).');
      } else if (typeof v !== 'boolean') fail(400, `Paramètre « ${key} » invalide.`);
      s[k][key] = v;
    }
  };
  bools('paymentMethods');
  bools('rules');
  bools('notifications');
  res.json(E.saveSettings(s));
});
