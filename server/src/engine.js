// Moteur unique : commandes client (CinetPay) et assistées (espèces) passent toutes ici.
import { randomBytes } from 'node:crypto';
import { all, one, run, tx, filters, HttpError } from './db.js';

// ── Utilitaires ────────────────────────────────────────────
export const fail = (status, message) => {
  throw new HttpError(status, message);
};
export const now = () => new Date().toISOString();
export const randomToken = (len) => randomBytes(Math.ceil((len * 3) / 4)).toString('base64url').slice(0, len);
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const randomCode = (len, alphabet = ALNUM) =>
  Array.from(randomBytes(len), (b) => alphabet[b % alphabet.length]).join('');
export const publicUrl = () => (process.env.PUBLIC_URL || 'http://localhost:4000').replace(/\/+$/, '');
export const cinetpayConfigured = () => Boolean(process.env.CINETPAY_APIKEY && process.env.CINETPAY_SITE_ID);
const sum = (xs) => xs.reduce((s, x) => s + x, 0);

/** Chaîne trimée ; `required` = message d'erreur si absente. */
export function text(v, max = 200, required = null) {
  if (v !== undefined && v !== null && typeof v !== 'string') fail(400, 'Texte invalide.');
  const s = (v ?? '').trim();
  if (!s) return required ? fail(400, required) : null;
  if (s.length > max) fail(400, `Texte trop long (${max} caractères maximum).`);
  return s;
}

export function toId(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) fail(400, 'Identifiant invalide.');
  return n;
}

/** Début du jour local (+ offset jours), en ISO. */
export function dayStart(d = new Date(), offsetDays = 0) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() + offsetDays);
  return x.toISOString();
}
export function parseDay(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) fail(400, 'Date invalide (format AAAA-MM-JJ).');
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
export const localDate = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export function avgMinutes(rows, from, to) {
  const v = rows.filter((r) => r[from] && r[to]).map((r) => (Date.parse(r[to]) - Date.parse(r[from])) / 60000);
  return v.length ? Math.round((sum(v) / v.length) * 10) / 10 : null;
}

// ── Paramètres ─────────────────────────────────────────────
export const DEFAULT_SETTINGS = {
  restaurantId: 'chakula-main',
  restaurantName: 'Chakula',
  logoUrl: null,
  currency: '$',
  currencyCode: 'USD',
  vatRate: 0.18,
  paymentMethods: { mobile_money: true, card: true, cash: true, other: true },
  address: 'Avenue du Commerce, Kinshasa',
  phone: '+243 990 000 000',
  email: 'contact@chakula.app',
  hours: 'Tous les jours, 11h – 23h',
  rules: {
    lateMinutes: 20,
    allowCancelBeforePreparation: true,
    waiterCanCancel: false,
    waiterCanServeWithoutQr: true,
    allowTableChangeUntilServed: true,
  },
  notifications: { waiter: true, kitchen: true, client: true, kitchenSound: true },
};

export function getSettings() {
  const row = one(`SELECT value FROM settings WHERE key = 'main'`);
  const s = row ? JSON.parse(row.value) : {};
  const d = DEFAULT_SETTINGS;
  return {
    ...d,
    ...s,
    restaurantId: d.restaurantId,
    paymentMethods: { ...d.paymentMethods, ...s.paymentMethods },
    rules: { ...d.rules, ...s.rules },
    notifications: { ...d.notifications, ...s.notifications },
    cinetpayConfigured: cinetpayConfigured(),
    demoPayments: !cinetpayConfigured(),
  };
}

export function saveSettings(s) {
  const { cinetpayConfigured: _c, demoPayments: _d, restaurantId: _r, ...stored } = s;
  run(`INSERT INTO settings (key, value) VALUES ('main', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, JSON.stringify(stored));
  return getSettings();
}

export function publicSettings(s = getSettings()) {
  const { restaurantId, restaurantName, logoUrl, currency, currencyCode, vatRate, paymentMethods, demoPayments } = s;
  return { restaurantId, restaurantName, logoUrl, currency, currencyCode, vatRate, paymentMethods, demoPayments };
}

// ── Vues JSON ──────────────────────────────────────────────
export const itemView = (it, favorite) => ({
  id: it.id,
  categoryId: it.category_id,
  name: it.name,
  description: it.description,
  price: it.price,
  promoPrice: it.promo_price,
  imageUrl: it.image_url,
  available: !!it.available,
  stock: it.stock,
  alertThreshold: it.alert_threshold,
  prepMinutes: it.prep_minutes,
  position: it.position,
  ...(favorite === undefined ? {} : { favorite }),
});

export const userView = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  active: !!u.active,
  createdAt: u.created_at,
});

const paymentSummary = (p, role) => ({
  id: p.id,
  method: p.method,
  provider: p.provider,
  status: p.status,
  amount: p.amount,
  reference: role === 'waiter' ? null : p.reference,
});

export const paymentView = (p) => ({
  ...paymentSummary(p),
  orderId: p.order_id,
  orderNumber: p.order_number,
  amountReceived: p.amount_received,
  change: p.change_due,
  createdAt: p.created_at,
});

export const invoiceView = (i) => ({
  id: i.id,
  number: i.number,
  orderId: i.order_id,
  orderNumber: i.order_number,
  total: i.total,
  createdAt: i.created_at,
});

export function orderRow(id) {
  return one(`SELECT * FROM orders WHERE id = ?`, id) ?? fail(404, 'Commande introuvable.');
}

/** Vue complète ; `role === 'waiter'` masque la référence de paiement. */
export function orderView(o, role = null) {
  if (typeof o === 'number') o = orderRow(o);
  // ponytail: 4 requêtes par commande (N+1) ; SQLite en process encaisse 200 lignes, regrouper si listes plus longues
  const items = all(
    `SELECT oi.*, i.image_url FROM order_items oi LEFT JOIN items i ON i.id = oi.item_id WHERE oi.order_id = ? ORDER BY oi.id`,
    o.id,
  );
  const p = one(`SELECT * FROM payments WHERE order_id = ? ORDER BY (status = 'success') DESC, id DESC LIMIT 1`, o.id);
  const waiter = o.waiter_id ? one(`SELECT name FROM users WHERE id = ?`, o.waiter_id) : null;
  return {
    id: o.id,
    number: o.number,
    code: o.code,
    source: o.source,
    status: o.status,
    tableNumber: o.table_number,
    customerId: o.customer_id,
    customerName: o.customer_name,
    customerPhone: o.customer_phone,
    waiterId: o.waiter_id,
    waiterName: waiter?.name ?? null,
    note: o.note,
    items: items.map((i) => ({
      id: i.id,
      itemId: i.item_id,
      name: i.name,
      imageUrl: i.image_url ?? null,
      unitPrice: i.unit_price,
      quantity: i.quantity,
      total: i.total,
      issue: i.issue,
    })),
    subtotal: o.subtotal,
    vatRate: o.vat_rate,
    vat: o.vat,
    discount: o.discount,
    total: o.total,
    payment: p ? paymentSummary(p, role) : null,
    events: all(`SELECT * FROM order_events WHERE order_id = ? ORDER BY at, id`, o.id).map((e) => ({
      id: e.id,
      type: e.type,
      label: e.label,
      at: e.at,
      userName: e.user_name,
    })),
    createdAt: o.created_at,
    paidAt: o.paid_at,
    startedAt: o.started_at,
    readyAt: o.ready_at,
    servedAt: o.served_at,
    cancelledAt: o.cancelled_at,
  };
}

/** Vue cuisine : ni client, ni prix, ni paiement. */
export function kitchenView(o) {
  if (typeof o === 'number') o = orderRow(o);
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    tableNumber: o.table_number,
    source: o.source,
    note: o.note,
    items: all(`SELECT id, name, quantity, issue FROM order_items WHERE order_id = ? ORDER BY id`, o.id),
    paidAt: o.paid_at,
    startedAt: o.started_at,
    readyAt: o.ready_at,
  };
}

/** Tables + état calculé (une table n'identifie jamais un client). */
export function tablesWithState(onlyActive) {
  const tables = all(`SELECT * FROM dining_tables ${onlyActive ? 'WHERE active = 1' : ''} ORDER BY number`);
  const recent = new Date(Date.now() - 45 * 60000).toISOString();
  const rows = all(
    `SELECT table_number, status FROM orders
     WHERE status IN ('received','preparing','ready')
        OR (status = 'pending_payment' AND created_at > ?)
        OR (status = 'served' AND served_at > ?)`,
    recent,
    recent,
  );
  const rank = { free: 0, occupied: 1, ordering: 2, ready: 3 };
  const stateOf = { pending_payment: 'occupied', served: 'occupied', received: 'ordering', preparing: 'ordering', ready: 'ready' };
  const state = new Map();
  for (const r of rows) {
    const s = stateOf[r.status];
    if (rank[s] > rank[state.get(r.table_number) ?? 'free']) state.set(r.table_number, s);
  }
  return tables.map((t) => ({
    id: t.id,
    number: t.number,
    qrToken: t.qr_token,
    active: !!t.active,
    state: state.get(t.number) ?? 'free',
  }));
}

// ── Briques internes ───────────────────────────────────────
function notify(type, message, orderId, audiences) {
  const enabled = getSettings().notifications;
  let aud = audiences.filter((a) => a === 'admin' || enabled[a] !== false);
  if (!aud.length) aud = ['admin'];
  run(
    `INSERT INTO notifications (type, message, order_id, audience, created_at) VALUES (?, ?, ?, ?, ?)`,
    type, message, orderId, aud.join(','), now(),
  );
}

function event(orderId, type, label, actor) {
  run(`INSERT INTO order_events (order_id, type, label, user_name, at) VALUES (?, ?, ?, ?, ?)`, orderId, type, label, actor?.name ?? null, now());
}

export function moveStock(itemId, delta, type, { reason = null, actor = null, orderId = null } = {}) {
  run(`UPDATE items SET stock = stock + ? WHERE id = ?`, delta, itemId);
  run(
    `INSERT INTO stock_movements (item_id, delta, type, reason, user_name, order_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    itemId, delta, type, reason, actor?.name ?? null, orderId, now(),
  );
}

export function totals(subtotal, vatRate) {
  const vat = Math.round(subtotal * vatRate);
  const discount = 0;
  return { subtotal, vat, discount, total: subtotal + vat - discount };
}

/** Valide le panier et fige les prix. 409 si indisponible / stock insuffisant. */
function priceLines(lines) {
  if (!Array.isArray(lines) || !lines.length) fail(400, 'Ajoutez au moins un article.');
  if (lines.length > 50) fail(400, 'Trop de lignes dans la commande.');
  const qty = new Map();
  for (const l of lines) {
    if (!Number.isInteger(l?.itemId) || l.itemId < 1) fail(400, 'Article invalide.');
    if (!Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > 99) fail(400, 'Quantité invalide (entre 1 et 99).');
    qty.set(l.itemId, (qty.get(l.itemId) ?? 0) + l.quantity);
  }
  return [...qty].map(([itemId, quantity]) => {
    const it = one(`SELECT * FROM items WHERE id = ? AND deleted = 0`, itemId);
    if (!it) fail(409, "Un article de la commande n'existe plus.");
    if (!it.available) fail(409, `${it.name} n'est pas disponible pour le moment.`);
    if (it.stock < quantity)
      fail(409, it.stock > 0 ? `Plus assez de ${it.name} en stock (reste ${it.stock}).` : `${it.name} est en rupture de stock.`);
    const unitPrice = it.promo_price ?? it.price;
    return { item: it, quantity, unitPrice, total: unitPrice * quantity };
  });
}

function insertLines(orderId, lines) {
  return lines.map((l) =>
    Number(
      run(
        `INSERT INTO order_items (order_id, item_id, name, unit_price, quantity, total) VALUES (?, ?, ?, ?, ?, ?)`,
        orderId, l.item.id, l.item.name, l.unitPrice, l.quantity, l.total,
      ).lastInsertRowid,
    ),
  );
}

function takeStock(o, orderItemIds, actor) {
  for (const oiId of orderItemIds) {
    const oi = one(`SELECT item_id, name, quantity FROM order_items WHERE id = ?`, oiId);
    moveStock(oi.item_id, -oi.quantity, 'order', { actor, orderId: o.id });
    // Seul cas où le stock peut devenir négatif : le paiement réel est déjà encaissé.
    if (one(`SELECT stock FROM items WHERE id = ?`, oi.item_id).stock < 0)
      notify('item_issue', `Commande #${o.number} : stock insuffisant pour ${oi.name}, à vérifier.`, o.id, ['admin']);
  }
}

function activeTable(n) {
  if (!Number.isInteger(n) || n < 1) fail(400, 'Numéro de table invalide.');
  if (!one(`SELECT 1 FROM dining_tables WHERE number = ? AND active = 1`, n)) fail(400, 'Table inconnue.');
}

function insertPayment(orderId, { method, provider, status, amount, amountReceived = null, change = null }) {
  return Number(
    run(
      `INSERT INTO payments (order_id, method, provider, status, amount, reference, amount_received, change_due, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      orderId, method, provider, status, amount, 'TX' + randomCode(8), amountReceived, change, now(),
    ).lastInsertRowid,
  );
}

function cashIn(due, received) {
  if (received === undefined || received === null) return { amountReceived: null, change: null };
  if (!Number.isInteger(received) || received < 0) fail(400, 'Montant reçu invalide.');
  if (received < due) fail(400, 'Montant reçu insuffisant.');
  return { amountReceived: received, change: received - due };
}

function staffMethod(payment) {
  const method = payment?.method;
  if (method !== 'cash' && method !== 'other') fail(400, 'Moyen de paiement invalide.');
  if (!getSettings().paymentMethods[method]) fail(400, "Ce moyen de paiement n'est pas proposé.");
  return method;
}

const NOT_SERVABLE = {
  pending_payment: "Cette commande n'est pas payée.",
  received: "Cette commande n'est pas encore prête.",
  preparing: "Cette commande n'est pas encore prête.",
  served: 'Cette commande a déjà été servie.',
  cancelled: 'Cette commande a été annulée.',
};

// ── Commandes ──────────────────────────────────────────────
/** Crée la commande en `pending_payment`. Retourne son id. */
export function createOrder({ items, tableNumber, note = null, source = 'client', customer = null, customerName = null, customerPhone = null, waiter = null }) {
  return tx(() => {
    activeTable(tableNumber);
    const lines = priceLines(items);
    const t = totals(sum(lines.map((l) => l.total)), getSettings().vatRate);
    const number = (one(`SELECT MAX(number) AS n FROM orders`).n ?? 1000) + 1;
    const id = Number(
      run(
        `INSERT INTO orders (number, code, source, status, table_number, customer_id, customer_name, customer_phone, waiter_id, note,
                             subtotal, vat_rate, vat, discount, total, created_at)
         VALUES (?, ?, ?, 'pending_payment', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        number, randomToken(24), source, tableNumber, customer?.id ?? null, customerName ?? customer?.name ?? null,
        customerPhone ?? customer?.phone ?? null, waiter?.id ?? null, note, t.subtotal, getSettings().vatRate, t.vat, t.discount, t.total, now(),
      ).lastInsertRowid,
    );
    insertLines(id, lines);
    event(id, 'created', 'Commande créée', waiter ?? customer);
    return id;
  });
}

/** Paiement confirmé (par le prestataire ou en caisse) : commande active, stock, facture, cuisine. */
export function confirmPayment(paymentId, actor = null, notifType = 'new_order') {
  return tx(() => {
    const p = one(`SELECT * FROM payments WHERE id = ?`, paymentId) ?? fail(404, 'Paiement introuvable.');
    if (p.status === 'success') return p.order_id; // idempotent (webhook + polling)
    const o = orderRow(p.order_id);
    run(`UPDATE payments SET status = 'success' WHERE id = ?`, p.id);
    if (o.status !== 'pending_payment') {
      // ponytail: double paiement / commande annulée entre-temps -> alerte admin, remboursement manuel
      notify('item_issue', `Commande #${o.number} : paiement ${p.reference} reçu alors que la commande n'attendait plus de paiement.`, o.id, ['admin']);
      return o.id;
    }
    const t = now();
    run(`UPDATE orders SET status = 'received', paid_at = ? WHERE id = ?`, t, o.id);
    takeStock(o, all(`SELECT id FROM order_items WHERE order_id = ?`, o.id).map((r) => r.id), actor);
    run(`INSERT INTO invoices (number, order_id, total, created_at) VALUES (?, ?, ?, ?)`, `FAC-${new Date(t).getFullYear()}-${o.number}`, o.id, o.total, t);
    event(o.id, 'paid', 'Paiement confirmé', actor);
    notify(
      notifType,
      notifType === 'new_assisted' ? `Nouvelle commande assistée #${o.number} — Table ${o.table_number}` : `Nouvelle commande #${o.number} — Table ${o.table_number}`,
      o.id,
      ['kitchen', 'admin'],
    );
    return o.id;
  });
}

/** Paiement échoué ou abandonné. La commande reste `pending_payment` et peut relancer un paiement. */
export function failPayment(paymentId, status = 'failed') {
  return tx(() => {
    const p = one(`SELECT * FROM payments WHERE id = ?`, paymentId) ?? fail(404, 'Paiement introuvable.');
    if (p.status !== 'pending') fail(409, "Ce paiement n'est plus en attente.");
    run(`UPDATE payments SET status = ? WHERE id = ?`, status, p.id);
    event(p.order_id, 'payment_failed', status === 'failed' ? 'Paiement échoué' : 'Paiement annulé', null);
    return p.order_id;
  });
}

/** Ouvre un paiement en ligne (CinetPay) pour une commande en attente. Retourne l'id du paiement. */
export function startOnlinePayment(code, method) {
  return tx(() => {
    if (method !== 'mobile_money' && method !== 'card') fail(400, 'Moyen de paiement invalide.');
    if (!getSettings().paymentMethods[method]) fail(400, "Ce moyen de paiement n'est pas proposé.");
    const o = one(`SELECT * FROM orders WHERE code = ?`, code) ?? fail(404, 'Commande introuvable.');
    if (o.status === 'cancelled') fail(409, 'Cette commande a été annulée.');
    if (o.status !== 'pending_payment') fail(409, 'Cette commande est déjà payée.');
    run(`UPDATE payments SET status = 'cancelled' WHERE order_id = ? AND status = 'pending'`, o.id);
    return insertPayment(o.id, { method, provider: 'cinetpay', status: 'pending', amount: o.total });
  });
}

/** Commande assistée : créée ET payée en une transaction. */
export function createAssistedOrder(b, waiter) {
  return tx(() => {
    const method = staffMethod(b.payment);
    const id = createOrder({ ...b, source: 'assisted', waiter });
    const o = orderRow(id);
    const cash = cashIn(o.total, b.payment.amountReceived);
    const pid = insertPayment(id, { method, provider: method === 'cash' ? 'cash' : 'manual', status: 'pending', amount: o.total, ...cash });
    confirmPayment(pid, waiter, 'new_assisted');
    return id;
  });
}

/** Ajout d'articles à une commande payée ; le supplément est encaissé immédiatement. */
export function addItems(orderId, { items, payment }, actor) {
  return tx(() => {
    const o = orderRow(orderId);
    if (!o.paid_at || !['received', 'preparing', 'ready'].includes(o.status))
      fail(409, "On ne peut plus ajouter d'articles à cette commande.");
    const method = staffMethod(payment);
    const lines = priceLines(items);
    const t = totals(o.subtotal + sum(lines.map((l) => l.total)), o.vat_rate);
    const extra = t.total - o.total;
    const cash = cashIn(extra, payment.amountReceived);
    const ids = insertLines(o.id, lines);
    // Une commande prête qui reçoit un ajout repart en cuisine.
    run(
      `UPDATE orders SET subtotal = ?, vat = ?, total = ?, status = CASE status WHEN 'ready' THEN 'preparing' ELSE status END,
              ready_at = CASE status WHEN 'ready' THEN NULL ELSE ready_at END WHERE id = ?`,
      t.subtotal, t.vat, t.total, o.id,
    );
    insertPayment(o.id, { method, provider: method === 'cash' ? 'cash' : 'manual', status: 'success', amount: extra, ...cash });
    takeStock(o, ids, actor);
    run(`UPDATE invoices SET total = ? WHERE order_id = ?`, t.total, o.id);
    const label = lines.map((l) => `+${l.quantity} × ${l.item.name}`).join(', ');
    event(o.id, 'items_added', label, actor);
    notify('new_order', `Commande #${o.number} : ajout ${label} — Table ${o.table_number}`, o.id, ['kitchen', 'admin']);
    return o.id;
  });
}

export function startOrder(orderId, actor) {
  return tx(() => {
    const o = orderRow(orderId);
    if (o.status === 'preparing') fail(409, 'La préparation a déjà commencé.');
    if (o.status !== 'received') fail(409, 'Cette commande ne peut pas passer en préparation.');
    run(`UPDATE orders SET status = 'preparing', started_at = ? WHERE id = ?`, now(), o.id);
    event(o.id, 'started', 'Préparation commencée', actor);
    return o.id;
  });
}

export function readyOrder(orderId, actor) {
  return tx(() => {
    const o = orderRow(orderId);
    if (o.status === 'ready') fail(409, 'Cette commande est déjà prête.');
    if (o.status === 'received') fail(409, "Commencez d'abord la préparation.");
    if (o.status !== 'preparing') fail(409, 'Cette commande ne peut pas passer en « prête ».');
    run(`UPDATE orders SET status = 'ready', ready_at = ? WHERE id = ?`, now(), o.id);
    event(o.id, 'ready', 'Commande prête', actor);
    notify('order_ready', `Commande #${o.number} prête — Table ${o.table_number}`, o.id, ['waiter']);
    return o.id;
  });
}

export function serveOrder(orderId, actor) {
  return tx(() => {
    const o = orderRow(orderId);
    if (o.status !== 'ready' || !o.paid_at) fail(409, NOT_SERVABLE[o.status] ?? "Cette commande n'est pas payée.");
    run(`UPDATE orders SET status = 'served', served_at = ?, waiter_id = COALESCE(waiter_id, ?) WHERE id = ?`, now(), actor?.id ?? null, o.id);
    event(o.id, 'served', 'Commande servie', actor);
    return o.id;
  });
}

/** Annulation : remet le stock si payée, rembourse le paiement réussi. */
export function cancelOrder(orderId, reason, actor) {
  return tx(() => {
    const why = text(reason, 200, "Indiquez la raison de l'annulation.");
    const o = orderRow(orderId);
    if (o.status === 'served') fail(409, 'Une commande servie ne peut pas être annulée.');
    if (o.status === 'cancelled') fail(409, 'Cette commande est déjà annulée.');
    run(`UPDATE orders SET status = 'cancelled', cancelled_at = ? WHERE id = ?`, now(), o.id);
    if (o.paid_at) {
      for (const oi of all(`SELECT item_id, quantity FROM order_items WHERE order_id = ?`, o.id))
        moveStock(oi.item_id, oi.quantity, 'cancel', { reason: why, actor, orderId: o.id });
    }
    // ponytail: CinetPay -> on marque `refunded`, le remboursement réel se fait dans le back-office CinetPay
    run(`UPDATE payments SET status = 'refunded' WHERE order_id = ? AND status = 'success'`, o.id);
    run(`UPDATE payments SET status = 'cancelled' WHERE order_id = ? AND status = 'pending'`, o.id);
    event(o.id, 'cancelled', `Commande annulée : ${why}`, actor);
    return o.id;
  });
}

export function changeTable(orderId, tableNumber, actor) {
  return tx(() => {
    const o = orderRow(orderId);
    if (o.status === 'served' || o.status === 'cancelled') fail(409, 'Impossible de changer de table : la commande est servie ou annulée.');
    if (!getSettings().rules.allowTableChangeUntilServed && ['preparing', 'ready'].includes(o.status))
      fail(409, "Le changement de table n'est plus possible pour cette commande.");
    activeTable(tableNumber);
    if (tableNumber === o.table_number) return o.id;
    run(`UPDATE orders SET table_number = ? WHERE id = ?`, tableNumber, o.id);
    const label = `Table ${o.table_number} → Table ${tableNumber}`;
    event(o.id, 'table_changed', label, actor);
    if (o.paid_at)
      notify('table_changed', `Commande #${o.number} déplacée — ${label}`, o.id, ['waiter', ...(['received', 'preparing'].includes(o.status) ? ['kitchen'] : [])]);
    return o.id;
  });
}

export function reportIssue(orderId, orderItemId, message, actor) {
  return tx(() => {
    const msg = text(message, 200, 'Décrivez le problème.');
    const o = orderRow(orderId);
    if (!['received', 'preparing', 'ready'].includes(o.status)) fail(409, "Cette commande n'est plus en cuisine.");
    const oi = one(`SELECT * FROM order_items WHERE id = ? AND order_id = ?`, orderItemId, o.id) ?? fail(404, 'Article introuvable dans cette commande.');
    run(`UPDATE order_items SET issue = ? WHERE id = ?`, msg, oi.id);
    event(o.id, 'item_issue', `Problème : ${oi.name} — ${msg}`, actor);
    notify('item_issue', `Commande #${o.number} : problème avec le ${oi.name}.`, o.id, ['waiter', 'admin']);
    return o.id;
  });
}

// ── Scan & notifications ───────────────────────────────────
const QR_RE = /^chakulaflow:\/\/(table|order)\/([A-Za-z0-9_-]+)(?:\?r=([^&]+))?$/;

export function scanOrder(payload, role = null) {
  const m = typeof payload === 'string' ? QR_RE.exec(payload.trim()) : null;
  if (!m || m[1] !== 'order') return { result: 'invalid', order: null };
  let r = null;
  try {
    r = m[3] ? decodeURIComponent(m[3]) : null;
  } catch {
    return { result: 'invalid', order: null };
  }
  if (r !== null && r !== getSettings().restaurantId) return { result: 'other_restaurant', order: null };
  const o = one(`SELECT * FROM orders WHERE code = ?`, m[2]);
  if (!o) return { result: 'invalid', order: null };
  const result = { pending_payment: 'unpaid', cancelled: 'cancelled', served: 'served', received: 'not_ready', preparing: 'not_ready', ready: 'ok' }[o.status];
  return { result, order: orderView(o, role) };
}

export function listNotifications(role, since = null) {
  const late = new Date(Date.now() - getSettings().rules.lateMinutes * 60000).toISOString();
  tx(() => {
    const rows = all(
      `SELECT id, number, ready_at FROM orders o WHERE status = 'ready' AND ready_at < ?
       AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.order_id = o.id AND n.type = 'order_late')`,
      late,
    );
    for (const o of rows) {
      const min = Math.round((Date.now() - Date.parse(o.ready_at)) / 60000);
      notify('order_late', `⚠ Commande #${o.number} attend depuis ${min} minutes`, o.id, ['waiter']);
    }
  });
  const f = filters();
  if (role !== 'admin') f.add(`(',' || audience || ',') LIKE ?`, `%,${role},%`); // l'admin voit toutes les audiences
  if (since) f.add('created_at > ?', since);
  return all(`SELECT * FROM notifications ${f.sql} ORDER BY created_at DESC, id DESC LIMIT 50`, ...f.params).map((n) => ({ id: n.id, type: n.type, message: n.message, orderId: n.order_id, createdAt: n.created_at }));
}

export const INVOICE_SELECT = `SELECT i.*, o.number AS order_number FROM invoices i JOIN orders o ON o.id = i.order_id`;

/** `invoice` = ligne issue de INVOICE_SELECT. */
export function invoiceDoc(invoice) {
  const s = getSettings();
  return {
    invoice: invoiceView(invoice),
    order: orderView(invoice.order_id),
    restaurant: { ...publicSettings(s), address: s.address, phone: s.phone, email: s.email },
  };
}
