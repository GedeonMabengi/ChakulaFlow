// Moteur unique : toute commande (client ou serveur, « en ligne » ou espèces) passe ici.
// création -> paiement confirmé -> stock décrémenté -> cuisine -> prête -> servie.
// Chaque fonction reçoit un Draft : si elle lève une erreur, rien n'est écrit (atomicité).
import type {
  CartLine, Category, DiningTable, MenuItem, NotificationType, OrderEventType, OrderItem, OrderSource, Payment,
  PaymentMethod, Role, Settings, StockMovementType, User,
} from '../types';
import { Draft, fail, ItemRow, nowIso, OrderRow, patch, reference, TableRow, token, UserRow } from './schema';

type Actor = UserRow | null;

const clean = (s: unknown, max: number) => (typeof s === 'string' ? s.trim().slice(0, max) : '');
const isInt = (n: unknown, min: number, max: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
const unit = (it: ItemRow) => it.promoPrice ?? it.price;

export function requireRole(actor: Actor, ...roles: Role[]): UserRow {
  if (!actor) fail(401, 'Connectez-vous pour continuer.');
  if (!roles.includes(actor.role)) fail(403, "Vous n'avez pas accès à cette action.");
  return actor;
}

// ── Utilitaires internes ──────────────────────────────────

function order(d: Draft, id: number): OrderRow {
  return d.db.orders.find((o) => o.id === id) ?? fail(404, 'Commande introuvable.');
}

export function orderIdByCode(d: Draft, code: string): number {
  return (d.db.orders.find((o) => o.code === code) ?? fail(404, 'Commande introuvable.')).id;
}

function put(d: Draft, o: OrderRow): OrderRow {
  const arr = d.w('orders');
  const i = arr.findIndex((x) => x.id === o.id);
  if (i < 0) arr.push(o);
  else arr[i] = o;
  return o;
}

function withEvent(d: Draft, o: OrderRow, type: OrderEventType, label: string, actor: Actor): OrderRow {
  return { ...o, events: [...o.events, { id: d.id('event'), type, label, at: nowIso(), userName: actor?.name ?? null }] };
}

function repriced(o: OrderRow): OrderRow {
  const subtotal = o.items.reduce((n, i) => n + i.total, 0);
  const vat = Math.round(subtotal * o.vatRate);
  return { ...o, subtotal, vat, total: subtotal + vat - o.discount };
}

function notify(d: Draft, type: NotificationType, message: string, orderId: number | null, audience: Role[]) {
  const on = d.db.settings.notifications;
  const to = audience.filter((r) => (r === 'waiter' ? on.waiter : r === 'kitchen' ? on.kitchen : true));
  if (!to.length) return;
  const list = d.w('notifications');
  list.unshift({ id: d.id('notification'), type, message, orderId, createdAt: nowIso(), audience: to });
  if (list.length > 200) list.length = 200;
}

function requireTable(d: Draft, n: unknown): TableRow {
  return d.db.tables.find((t) => t.number === n && t.active) ?? fail(400, 'Table inconnue.');
}

/** Valide les lignes (dispo commerciale + stock) et construit les OrderItem. */
function buildLines(d: Draft, lines: CartLine[]): OrderItem[] {
  if (!Array.isArray(lines) || !lines.length) fail(400, 'La commande est vide.');
  const merged = new Map<number, number>();
  for (const l of lines) {
    if (!isInt(l?.quantity, 1, 99)) fail(400, 'Quantité invalide.');
    merged.set(l.itemId, (merged.get(l.itemId) ?? 0) + l.quantity);
  }
  return [...merged].map(([itemId, quantity]) => {
    const it = d.db.items.find((i) => i.id === itemId && !i.deleted) ?? fail(404, 'Article introuvable.');
    if (!it.available) fail(409, `${it.name} n'est pas disponible pour le moment.`);
    if (it.stock < quantity) {
      fail(409, it.stock <= 0 ? `${it.name} est épuisé.` : `Plus assez de ${it.name} en stock (reste ${it.stock}).`);
    }
    const p = unit(it);
    return { id: d.id('orderItem'), itemId, name: it.name, imageUrl: it.imageUrl, unitPrice: p, quantity, total: p * quantity, issue: null };
  });
}

export function moveStock(
  d: Draft, itemId: number, delta: number, type: StockMovementType,
  opts: { reason?: string | null; actor?: Actor; orderNumber?: number | null } = {},
) {
  const it = patch(d.w('items'), itemId, (x) => ({ ...x, stock: x.stock + delta }));
  d.w('movements').unshift({
    id: d.id('movement'), itemId, itemName: it.name, delta, type, reason: opts.reason ?? null,
    userName: opts.actor?.name ?? null, orderNumber: opts.orderNumber ?? null, createdAt: nowIso(),
  });
  if (it.stock < 0) notify(d, 'item_issue', `Stock négatif : ${it.name} (${it.stock}).`, null, ['admin']);
}

function addPayment(d: Draft, o: OrderRow, p: Pick<Payment, 'method' | 'provider' | 'status' | 'amount'> & Partial<Payment>): Payment {
  const row: Payment = {
    id: d.id('payment'), orderId: o.id, orderNumber: o.number, reference: reference(),
    amountReceived: null, change: null, createdAt: nowIso(), ...p,
  };
  d.w('payments').unshift(row);
  return row;
}

/** Encaissement confirmé : statut, stock, facture, cuisine. Point de passage unique. */
function confirm(d: Draft, orderId: number, assisted: boolean, actor: Actor) {
  let o = order(d, orderId);
  if (o.status !== 'pending_payment') fail(409, 'Cette commande est déjà payée.');
  for (const l of o.items) moveStock(d, l.itemId, -l.quantity, 'order', { orderNumber: o.number });
  o = withEvent(d, { ...o, status: 'received', paidAt: nowIso() }, 'paid', 'Paiement confirmé', actor);
  put(d, o);
  d.w('invoices').unshift({
    id: d.id('invoice'), number: `FAC-${new Date(o.paidAt!).getFullYear()}-${o.number}`,
    orderId: o.id, orderNumber: o.number, total: o.total, createdAt: o.paidAt!,
  });
  if (assisted) notify(d, 'new_assisted', `Nouvelle commande assistée #${o.number} — Table ${o.tableNumber}`, o.id, ['kitchen', 'admin']);
  else notify(d, 'new_order', `Nouvelle commande #${o.number} — Table ${o.tableNumber}`, o.id, ['kitchen', 'admin']);
}

function cashPayment(total: number, payment: { method: PaymentMethod; amountReceived?: number }) {
  if (payment?.method !== 'cash' && payment?.method !== 'other') fail(400, 'Mode de paiement invalide.');
  const received = payment.amountReceived;
  if (received !== undefined && received !== null) {
    if (!isInt(received, 0, 100_000_000)) fail(400, 'Montant reçu invalide.');
    if (received < total) fail(400, 'Montant reçu insuffisant.');
  }
  return {
    method: payment.method,
    provider: payment.method === 'cash' ? ('cash' as const) : ('manual' as const),
    status: 'success' as const,
    amount: total,
    amountReceived: received ?? null,
    change: received != null ? received - total : null,
  };
}

// ── Auth ──────────────────────────────────────────────────

export function login(d: Draft, identifier: string, password: string): UserRow {
  const id = clean(identifier, 120).toLowerCase();
  const u = d.db.users.find((x) => x.email?.toLowerCase() === id || x.phone === id);
  if (!u || u.password !== password) fail(401, 'Identifiant ou mot de passe incorrect.');
  if (!u.active) fail(403, 'Ce compte est désactivé.');
  d.set('sessionUserId', u.id);
  return u;
}

export function logout(d: Draft) {
  d.set('sessionUserId', null);
}

function checkUnique(d: Draft, email: string | null, phone: string | null, exceptId?: number) {
  const clash = d.db.users.find((u) => u.id !== exceptId && ((email && u.email?.toLowerCase() === email.toLowerCase()) || (phone && u.phone === phone)));
  if (clash) fail(409, 'Cet email ou ce téléphone est déjà utilisé.');
}

function newUser(d: Draft, b: { name: string; email?: string; phone?: string; password: string; role: Role }): UserRow {
  const name = clean(b.name, 80);
  const email = clean(b.email, 120) || null;
  const phone = clean(b.phone, 30) || null;
  if (!name) fail(400, 'Le nom est requis.');
  if (!email && !phone) fail(400, 'Un email ou un téléphone est requis.');
  if (email && !/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Email invalide.');
  if (typeof b.password !== 'string' || b.password.length < 6) fail(400, 'Le mot de passe doit contenir au moins 6 caractères.');
  checkUnique(d, email, phone);
  const u: UserRow = { id: d.id('user'), name, email, phone, role: b.role, active: true, createdAt: nowIso(), password: b.password };
  d.w('users').push(u);
  return u;
}

export function register(d: Draft, b: { name: string; phone?: string; email?: string; password: string }): UserRow {
  const u = newUser(d, { ...b, role: 'client' });
  d.set('sessionUserId', u.id);
  return u;
}

// ── Client ────────────────────────────────────────────────

export function toggleFavorite(d: Draft, actor: Actor, itemId: number): boolean {
  const u = requireRole(actor, 'client', 'admin', 'waiter', 'kitchen');
  const cur = d.db.favorites[u.id] ?? [];
  const on = !cur.includes(itemId);
  d.set('favorites', { ...d.db.favorites, [u.id]: on ? [...cur, itemId] : cur.filter((x) => x !== itemId) });
  return on;
}

export function createOrder(d: Draft, actor: Actor, b: { items: CartLine[]; tableNumber: number; note?: string }, source: OrderSource = 'client'): number {
  const table = requireTable(d, b.tableNumber);
  const items = buildLines(d, b.items);
  const client = actor?.role === 'client' ? actor : null;
  const o: OrderRow = repriced({
    id: d.id('order'), number: d.id('orderNumber'), code: token(24), source, status: 'pending_payment',
    tableNumber: table.number, customerId: client?.id ?? null, customerName: client?.name ?? null,
    customerPhone: client?.phone ?? null, waiterId: null, waiterName: null, note: clean(b.note, 300) || null,
    items, subtotal: 0, vatRate: d.db.settings.vatRate, vat: 0, discount: 0, total: 0, events: [],
    createdAt: nowIso(), paidAt: null, startedAt: null, readyAt: null, servedAt: null, cancelledAt: null,
  });
  put(d, withEvent(d, o, 'created', 'Commande créée', actor));
  return o.id;
}

/** Paiement « en ligne » simulé : crée un paiement en attente (aucun prestataire en phase locale). */
export function payOrder(d: Draft, code: string, method: PaymentMethod): number {
  const o = order(d, orderIdByCode(d, code));
  if (o.status !== 'pending_payment') fail(409, 'Cette commande est déjà payée.');
  if ((method !== 'mobile_money' && method !== 'card') || !d.db.settings.paymentMethods[method]) {
    fail(400, "Ce moyen de paiement n'est pas disponible.");
  }
  const payments = d.w('payments');
  payments.forEach((p, i) => {
    if (p.orderId === o.id && p.status === 'pending') payments[i] = { ...p, status: 'cancelled' };
  });
  return addPayment(d, o, { method, provider: 'cinetpay', status: 'pending', amount: o.total }).id;
}

export function settlePayment(d: Draft, paymentId: number, outcome: 'success' | 'failed' | 'cancelled'): number {
  const p = d.db.payments.find((x) => x.id === paymentId) ?? fail(404, 'Paiement introuvable.');
  if (p.status !== 'pending') fail(409, 'Ce paiement est déjà traité.');
  patch(d.w('payments'), p.id, (x) => ({ ...x, status: outcome }));
  if (outcome === 'success') confirm(d, p.orderId, false, null);
  else if (outcome === 'failed') put(d, withEvent(d, order(d, p.orderId), 'payment_failed', 'Paiement échoué', null));
  return p.orderId;
}

export function changeTable(d: Draft, actor: Actor, orderId: number, tableNumber: number) {
  const o = order(d, orderId);
  if (o.status === 'served' || o.status === 'cancelled') fail(409, 'Cette commande ne peut plus changer de table.');
  if (!d.db.settings.rules.allowTableChangeUntilServed && o.status === 'ready') fail(409, 'La commande est prête : demandez au serveur.');
  const t = requireTable(d, tableNumber);
  if (t.number === o.tableNumber) return;
  const label = `Table ${o.tableNumber} → Table ${t.number}`;
  put(d, withEvent(d, { ...o, tableNumber: t.number }, 'table_changed', label, actor));
  notify(d, 'table_changed', `Commande #${o.number} déplacée — ${label}`, o.id, o.status === 'preparing' ? ['waiter', 'kitchen', 'admin'] : ['waiter', 'admin']);
}

// ── Serveur ───────────────────────────────────────────────

export function createAssistedOrder(d: Draft, actor: Actor, b: {
  items: CartLine[]; tableNumber: number; customerName?: string; customerPhone?: string; note?: string;
  payment: { method: PaymentMethod; amountReceived?: number };
}): number {
  const staff = requireRole(actor, 'waiter', 'admin');
  const id = createOrder(d, staff, b, 'assisted');
  const o = put(d, {
    ...order(d, id),
    waiterId: staff.id, waiterName: staff.name,
    customerName: clean(b.customerName, 80) || null, customerPhone: clean(b.customerPhone, 30) || null,
  });
  addPayment(d, o, cashPayment(o.total, b.payment));
  confirm(d, id, true, staff);
  return id;
}

export function addOrderItems(d: Draft, actor: Actor, id: number, b: {
  items: CartLine[]; payment: { method: PaymentMethod; amountReceived?: number };
}) {
  const staff = requireRole(actor, 'waiter', 'admin');
  let o = order(d, id);
  if (o.status === 'pending_payment' || o.status === 'served' || o.status === 'cancelled') {
    fail(409, 'On ne peut plus ajouter d’articles à cette commande.');
  }
  const added = buildLines(d, b.items);
  const items = o.items.slice();
  for (const l of added) {
    const i = items.findIndex((x) => x.itemId === l.itemId && x.unitPrice === l.unitPrice);
    if (i >= 0) items[i] = { ...items[i], quantity: items[i].quantity + l.quantity, total: items[i].total + l.total };
    else items.push(l);
  }
  const before = o.total;
  o = repriced({ ...o, items });
  addPayment(d, o, cashPayment(o.total - before, b.payment));
  for (const l of added) moveStock(d, l.itemId, -l.quantity, 'order', { orderNumber: o.number, actor: staff });
  const label = added.map((l) => `+${l.quantity} × ${l.name}`).join(', ');
  if (o.status === 'ready') o = { ...o, status: 'preparing', readyAt: null };
  put(d, withEvent(d, o, 'items_added', label, staff));
  notify(d, 'new_order', `Ajout sur la commande #${o.number} — Table ${o.tableNumber} : ${label}`, o.id, ['kitchen']);
  const inv = d.db.invoices.find((x) => x.orderId === o.id);
  if (inv) patch(d.w('invoices'), inv.id, (x) => ({ ...x, total: o.total }));
}

export function serveOrder(d: Draft, actor: Actor, id: number) {
  const staff = requireRole(actor, 'waiter', 'admin');
  const o = order(d, id);
  const why = {
    pending_payment: "Cette commande n'est pas payée.",
    received: "Cette commande n'est pas encore prête.",
    preparing: "Cette commande n'est pas encore prête.",
    served: 'Cette commande a déjà été servie.',
    cancelled: 'Cette commande a été annulée.',
    ready: null,
  }[o.status];
  if (why) fail(409, why);
  put(d, withEvent(d, { ...o, status: 'served', servedAt: nowIso() }, 'served', 'Commande servie', staff));
}

export function cancelOrder(d: Draft, actor: Actor, id: number, reason: string) {
  const staff = requireRole(actor, 'waiter', 'admin');
  const { rules } = d.db.settings;
  const o = order(d, id);
  const why = clean(reason, 200);
  if (!why) fail(400, "Indiquez la raison de l'annulation.");
  if (o.status === 'served' || o.status === 'cancelled') fail(409, 'Cette commande ne peut plus être annulée.');
  if (staff.role === 'waiter') {
    if (!rules.waiterCanCancel) fail(403, "Vous n'avez pas le droit d'annuler une commande.");
    if (rules.allowCancelBeforePreparation && (o.status === 'preparing' || o.status === 'ready')) {
      fail(409, 'La préparation a commencé : seul un administrateur peut annuler.');
    }
  }
  if (o.paidAt) for (const l of o.items) moveStock(d, l.itemId, l.quantity, 'cancel', { orderNumber: o.number, actor: staff, reason: why });
  const payments = d.w('payments');
  payments.forEach((p, i) => {
    if (p.orderId !== o.id) return;
    if (p.status === 'success') payments[i] = { ...p, status: 'refunded' };
    else if (p.status === 'pending') payments[i] = { ...p, status: 'cancelled' };
  });
  put(d, withEvent(d, { ...o, status: 'cancelled', cancelledAt: nowIso() }, 'cancelled', `Commande annulée : ${why}`, staff));
}

// ── Cuisine ───────────────────────────────────────────────

export function startOrder(d: Draft, actor: Actor, id: number) {
  const cook = requireRole(actor, 'kitchen', 'admin');
  const o = order(d, id);
  if (o.status !== 'received') fail(409, 'Cette commande ne peut pas être commencée.');
  put(d, withEvent(d, { ...o, status: 'preparing', startedAt: nowIso() }, 'started', 'Préparation commencée', cook));
}

export function readyOrder(d: Draft, actor: Actor, id: number) {
  const cook = requireRole(actor, 'kitchen', 'admin');
  const o = order(d, id);
  if (o.status !== 'preparing') fail(409, "Commencez la préparation avant de la marquer prête.");
  put(d, withEvent(d, { ...o, status: 'ready', readyAt: nowIso() }, 'ready', 'Commande prête', cook));
  notify(d, 'order_ready', `Commande #${o.number} prête — Table ${o.tableNumber}`, o.id, ['waiter']);
}

export function reportIssue(d: Draft, actor: Actor, id: number, orderItemId: number, message: string) {
  const cook = requireRole(actor, 'kitchen', 'admin');
  const msg = clean(message, 160);
  if (!msg) fail(400, 'Décrivez le problème.');
  const o = order(d, id);
  const line = o.items.find((l) => l.id === orderItemId) ?? fail(404, 'Article introuvable.');
  const next = { ...o, items: o.items.map((l) => (l.id === orderItemId ? { ...l, issue: msg } : l)) };
  put(d, withEvent(d, next, 'item_issue', `Problème : ${line.name} — ${msg}`, cook));
  notify(d, 'item_issue', `Commande #${o.number} : problème avec ${line.name} (${msg}).`, o.id, ['waiter', 'admin']);
}

// ── Admin : menu ──────────────────────────────────────────

type ItemInput = Partial<Omit<MenuItem, 'id' | 'favorite'>>;

function checkItem(d: Draft, b: ItemInput, partial: boolean) {
  if ((!partial || b.name !== undefined) && !clean(b.name, 80)) fail(400, 'Le nom est requis.');
  if ((!partial || b.price !== undefined) && !isInt(b.price, 0, 100_000_000)) fail(400, 'Prix invalide.');
  if (b.promoPrice != null && !isInt(b.promoPrice, 0, 100_000_000)) fail(400, 'Prix promotionnel invalide.');
  if ((!partial || b.categoryId !== undefined) && !d.db.categories.some((c) => c.id === b.categoryId)) fail(400, 'Catégorie inconnue.');
  if (b.alertThreshold !== undefined && !isInt(b.alertThreshold, 0, 100_000)) fail(400, "Seuil d'alerte invalide.");
  if (b.prepMinutes != null && !isInt(b.prepMinutes, 0, 600)) fail(400, 'Temps de préparation invalide.');
}

export function createItem(d: Draft, actor: Actor, b: Omit<MenuItem, 'id' | 'favorite'>): number {
  const admin = requireRole(actor, 'admin');
  checkItem(d, b, false);
  const stock = isInt(b.stock, 0, 100_000) ? b.stock : 0;
  const it: ItemRow = {
    id: d.id('item'), categoryId: b.categoryId, name: clean(b.name, 80), description: clean(b.description, 400),
    price: b.price, promoPrice: b.promoPrice ?? null, imageUrl: b.imageUrl ?? null, available: b.available !== false,
    stock: 0, alertThreshold: b.alertThreshold ?? 5, prepMinutes: b.prepMinutes ?? null,
    position: Number.isInteger(b.position) ? b.position : d.db.items.length, deleted: false,
  };
  d.w('items').push(it);
  if (stock) moveStock(d, it.id, stock, 'restock', { reason: 'Stock initial', actor: admin });
  return it.id;
}

export function updateItem(d: Draft, actor: Actor, id: number, b: ItemInput) {
  requireRole(actor, 'admin');
  checkItem(d, b, true);
  const { stock: _ignored, ...rest } = b;
  patch(d.w('items'), id, (x) => ({
    ...x, ...rest,
    ...(rest.name !== undefined ? { name: clean(rest.name, 80) } : null),
    ...(rest.description !== undefined ? { description: clean(rest.description, 400) } : null),
  }));
}

export function deleteItem(d: Draft, actor: Actor, id: number) {
  requireRole(actor, 'admin');
  const used = d.db.orders.some((o) => o.items.some((l) => l.itemId === id));
  if (used) patch(d.w('items'), id, (x) => ({ ...x, deleted: true, available: false }));
  else d.set('items', d.db.items.filter((x) => x.id !== id));
}

export function createCategory(d: Draft, actor: Actor, name: string): number {
  requireRole(actor, 'admin');
  const n = clean(name, 60);
  if (!n) fail(400, 'Le nom est requis.');
  const c: Category = { id: d.id('category'), name: n, position: d.db.categories.length };
  d.w('categories').push(c);
  return c.id;
}

export function updateCategory(d: Draft, actor: Actor, id: number, name: string) {
  requireRole(actor, 'admin');
  const n = clean(name, 60);
  if (!n) fail(400, 'Le nom est requis.');
  patch(d.w('categories'), id, (c) => ({ ...c, name: n }));
}

export function deleteCategory(d: Draft, actor: Actor, id: number) {
  requireRole(actor, 'admin');
  if (d.db.items.some((i) => i.categoryId === id && !i.deleted)) fail(409, 'Cette catégorie contient des articles.');
  d.set('categories', d.db.categories.filter((c) => c.id !== id));
}

export function reorderCategories(d: Draft, actor: Actor, ids: number[]) {
  requireRole(actor, 'admin');
  d.set('categories', d.db.categories.map((c) => ({ ...c, position: ids.indexOf(c.id) < 0 ? ids.length : ids.indexOf(c.id) })));
}

export function adjustStock(d: Draft, actor: Actor, itemId: number, b: { delta: number; type: StockMovementType; reason?: string }) {
  const admin = requireRole(actor, 'admin');
  if (!isInt(b.delta, -100_000, 100_000) || b.delta === 0) fail(400, 'Quantité invalide.');
  if (!['restock', 'adjustment', 'loss'].includes(b.type)) fail(400, 'Type de mouvement invalide.');
  moveStock(d, itemId, b.delta, b.type, { reason: clean(b.reason, 200) || null, actor: admin });
}

// ── Admin : utilisateurs ──────────────────────────────────

export function createUser(d: Draft, actor: Actor, b: { name: string; email?: string; phone?: string; role: Role; password: string }): number {
  requireRole(actor, 'admin');
  return newUser(d, b).id;
}

export function updateUser(d: Draft, actor: Actor, id: number, b: Partial<Pick<User, 'name' | 'email' | 'phone' | 'role' | 'active'>>) {
  const admin = requireRole(actor, 'admin');
  if (id === admin.id && (b.active === false || (b.role && b.role !== 'admin'))) fail(409, 'Vous ne pouvez pas retirer votre propre accès.');
  const email = b.email === undefined ? undefined : clean(b.email, 120) || null;
  const phone = b.phone === undefined ? undefined : clean(b.phone, 30) || null;
  checkUnique(d, email ?? null, phone ?? null, id);
  patch(d.w('users'), id, (u) => ({
    ...u,
    ...(b.name !== undefined ? { name: clean(b.name, 80) || u.name } : null),
    ...(email !== undefined ? { email } : null),
    ...(phone !== undefined ? { phone } : null),
    ...(b.role ? { role: b.role } : null),
    ...(b.active !== undefined ? { active: b.active } : null),
  }));
}

export function deleteUser(d: Draft, actor: Actor, id: number) {
  const admin = requireRole(actor, 'admin');
  if (id === admin.id) fail(409, 'Vous ne pouvez pas supprimer votre propre compte.');
  d.set('users', d.db.users.filter((u) => u.id !== id));
}

export function resetPassword(d: Draft, actor: Actor, id: number): string {
  requireRole(actor, 'admin');
  const pw = token(8, 'abcdefghjkmnpqrstuvwxyz23456789');
  patch(d.w('users'), id, (u) => ({ ...u, password: pw }));
  return pw;
}

// ── Admin : tables ────────────────────────────────────────

export function createTable(d: Draft, actor: Actor, number: number): number {
  requireRole(actor, 'admin');
  if (!isInt(number, 1, 9999)) fail(400, 'Numéro de table invalide.');
  if (d.db.tables.some((t) => t.number === number)) fail(409, 'Ce numéro de table existe déjà.');
  const t: TableRow = { id: d.id('table'), number, qrToken: token(16), active: true };
  d.w('tables').push(t);
  return t.id;
}

const ACTIVE = new Set(['pending_payment', 'received', 'preparing', 'ready']);

export function updateTable(d: Draft, actor: Actor, id: number, b: Partial<Pick<DiningTable, 'number' | 'active'>>) {
  requireRole(actor, 'admin');
  const t = d.db.tables.find((x) => x.id === id) ?? fail(404, 'Table introuvable.');
  if (b.number !== undefined && b.number !== t.number) {
    if (!isInt(b.number, 1, 9999)) fail(400, 'Numéro de table invalide.');
    if (d.db.tables.some((x) => x.number === b.number)) fail(409, 'Ce numéro de table existe déjà.');
    if (d.db.orders.some((o) => o.tableNumber === t.number && ACTIVE.has(o.status))) fail(409, 'Des commandes sont en cours sur cette table.');
  }
  patch(d.w('tables'), id, (x) => ({ ...x, ...b }));
}

export function deleteTable(d: Draft, actor: Actor, id: number) {
  requireRole(actor, 'admin');
  const t = d.db.tables.find((x) => x.id === id) ?? fail(404, 'Table introuvable.');
  if (d.db.orders.some((o) => o.tableNumber === t.number && ACTIVE.has(o.status))) fail(409, 'Des commandes sont en cours sur cette table.');
  d.set('tables', d.db.tables.filter((x) => x.id !== id));
}

export function regenerateTableQr(d: Draft, actor: Actor, id: number) {
  requireRole(actor, 'admin');
  patch(d.w('tables'), id, (x) => ({ ...x, qrToken: token(16) }));
}

// ── Admin : paiements & réglages ──────────────────────────

export function refundPayment(d: Draft, actor: Actor, id: number) {
  requireRole(actor, 'admin');
  const p = d.db.payments.find((x) => x.id === id) ?? fail(404, 'Paiement introuvable.');
  if (p.status !== 'success') fail(409, 'Seul un paiement réussi peut être remboursé.');
  patch(d.w('payments'), id, (x) => ({ ...x, status: 'refunded' }));
}

export function updateSettings(d: Draft, actor: Actor, b: Partial<Settings>) {
  requireRole(actor, 'admin');
  const s = d.db.settings;
  if (b.vatRate !== undefined && !(typeof b.vatRate === 'number' && b.vatRate >= 0 && b.vatRate <= 1)) fail(400, 'TVA invalide.');
  if (b.rules?.lateMinutes !== undefined && !isInt(b.rules.lateMinutes, 1, 600)) fail(400, 'Délai de retard invalide.');
  if (b.restaurantName !== undefined && !clean(b.restaurantName, 80)) fail(400, 'Le nom du restaurant est requis.');
  const { restaurantId: _r, cinetpayConfigured: _c, demoPayments: _d, ...rest } = b;
  d.set('settings', {
    ...s, ...rest,
    paymentMethods: { ...s.paymentMethods, ...b.paymentMethods },
    rules: { ...s.rules, ...b.rules },
    notifications: { ...s.notifications, ...b.notifications },
  });
}
