// Lectures pures sur la base locale. Mêmes formes de réponse que `api.ts` (y compris le filtrage par rôle).
import type {
  AppNotification, Dashboard, DiningTable, Invoice, InvoiceDoc, KitchenOrder, MenuItem, Order, OrderSource,
  OrderStatus, Payment, PaymentMethod, PaymentStatus, PublicSettings, ReportPeriod, Reports, Role, ScanResult,
  Settings, StockMovement, StockMovementType, TableState, TopItem, User,
} from '../types';
import { parseQr } from '../qr';
import { requireRole } from './engine';
import { DB, dayStart, fail, ItemRow, minutesBetween, OrderRow, UserRow } from './schema';

export const me = (db: DB): UserRow | null => db.users.find((u) => u.id === db.sessionUserId && u.active) ?? null;

export const publicUser = ({ password: _p, ...u }: UserRow): User => u;
const byNewest = <T extends { createdAt: string }>(a: T, b: T) => (a.createdAt < b.createdAt ? 1 : -1);
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
const sameDay = (iso: string, day: number) => Date.parse(iso) >= day && Date.parse(iso) < day + 86_400_000;

function toItem(db: DB, it: ItemRow): MenuItem {
  const { deleted: _d, ...rest } = it;
  const u = me(db);
  return u ? { ...rest, favorite: (db.favorites[u.id] ?? []).includes(it.id) } : rest;
}

/** Commande vue par l'utilisateur courant : dernier paiement réussi, référence masquée pour le serveur. */
export function toOrder(db: DB, o: OrderRow): Order {
  const mine = db.payments.filter((p) => p.orderId === o.id);
  const p = mine.find((x) => x.status === 'success') ?? mine[0] ?? null;
  const hideRef = me(db)?.role === 'waiter';
  return {
    ...o,
    payment: p && {
      id: p.id, method: p.method, provider: p.provider, status: p.status, amount: p.amount,
      reference: hideRef ? null : p.reference,
    },
  };
}

function toKitchen(o: OrderRow): KitchenOrder {
  return {
    id: o.id, number: o.number, status: o.status as KitchenOrder['status'], tableNumber: o.tableNumber, source: o.source,
    note: o.note, items: o.items.map((l) => ({ id: l.id, name: l.name, quantity: l.quantity, issue: l.issue })),
    paidAt: o.paidAt!, startedAt: o.startedAt, readyAt: o.readyAt,
  };
}

const findOrder = (db: DB, id: number) => db.orders.find((o) => o.id === id) ?? fail(404, 'Commande introuvable.');

// ── Public / client ───────────────────────────────────────

export function publicSettings(db: DB): PublicSettings {
  const s = db.settings;
  return {
    restaurantId: s.restaurantId, restaurantName: s.restaurantName, logoUrl: s.logoUrl, currency: s.currency,
    currencyCode: s.currencyCode, vatRate: s.vatRate, paymentMethods: s.paymentMethods, demoPayments: true,
  };
}

export function menu(db: DB) {
  return {
    categories: [...db.categories].sort((a, b) => a.position - b.position),
    items: db.items.filter((i) => !i.deleted).sort((a, b) => a.position - b.position).map((i) => toItem(db, i)),
  };
}

function tableState(db: DB, number: number, now: number): TableState {
  const os = db.orders.filter((o) => o.tableNumber === number);
  if (os.some((o) => o.status === 'ready')) return 'ready';
  if (os.some((o) => o.status === 'received' || o.status === 'preparing')) return 'ordering';
  const recent = os.some((o) => o.status === 'pending_payment' || (o.status === 'served' && o.servedAt && now - Date.parse(o.servedAt) < 45 * 60_000));
  return recent ? 'occupied' : 'free';
}

// ponytail: états/retards calculés à chaque changement de la base, pas à la minute ; ajouter un tick si besoin.
const withState = (db: DB, now = Date.now()) => (t: DB['tables'][number]): DiningTable => ({ ...t, state: tableState(db, t.number, now) });

export const tables = (db: DB) => db.tables.filter((t) => t.active).sort((a, b) => a.number - b.number).map(withState(db));

export function tableByQr(db: DB, token: string): DiningTable {
  const t = db.tables.find((x) => x.qrToken === token && x.active) ?? fail(404, 'QR de table inconnu.');
  return withState(db)(t);
}

export function orderByCode(db: DB, code: string): Order {
  return toOrder(db, db.orders.find((o) => o.code === code) ?? fail(404, 'Commande introuvable.'));
}

export function myOrders(db: DB): Order[] {
  const u = me(db) ?? fail(401, 'Connectez-vous pour voir vos commandes.');
  return db.orders.filter((o) => o.customerId === u.id).sort(byNewest).map((o) => toOrder(db, o));
}

function invoiceDoc(db: DB, inv: Invoice): InvoiceDoc {
  const s = db.settings;
  return {
    invoice: inv,
    order: toOrder(db, findOrder(db, inv.orderId)),
    restaurant: { ...publicSettings(db), address: s.address, phone: s.phone, email: s.email },
  };
}

export function invoiceByCode(db: DB, code: string): InvoiceDoc {
  const o = db.orders.find((x) => x.code === code) ?? fail(404, 'Commande introuvable.');
  const inv = db.invoices.find((i) => i.orderId === o.id) ?? fail(404, "La facture sera disponible après le paiement.");
  return invoiceDoc(db, inv);
}

// ── Personnel ─────────────────────────────────────────────

export type OrderQuery = {
  status?: OrderStatus; q?: string; date?: string; tableNumber?: number; waiterId?: number;
  method?: PaymentMethod; source?: OrderSource; paid?: boolean;
};

export function orders(db: DB, q: OrderQuery = {}): Order[] {
  requireRole(me(db), 'waiter', 'admin');
  const text = q.q?.trim().toLowerCase().replace(/^#/, '');
  const day = q.date ? new Date(`${q.date}T00:00:00`).getTime() : null;
  return db.orders
    .filter((o) => {
      if (q.status) { if (o.status !== q.status) return false; }
      else if (q.paid === false) { if (o.paidAt) return false; }
      else if (o.status === 'pending_payment') return false;
      if (q.paid === true && !o.paidAt) return false;
      if (q.tableNumber && o.tableNumber !== q.tableNumber) return false;
      if (q.waiterId && o.waiterId !== q.waiterId) return false;
      if (q.source && o.source !== q.source) return false;
      if (q.method && !db.payments.some((p) => p.orderId === o.id && p.method === q.method)) return false;
      if (day !== null && !sameDay(o.createdAt, day)) return false;
      if (text) {
        const hay = `${o.number} ${o.customerName ?? ''} table ${o.tableNumber}`.toLowerCase();
        if (!hay.includes(text)) return false;
      }
      return true;
    })
    .sort(byNewest)
    .slice(0, 200)
    .map((o) => toOrder(db, o));
}

export function order(db: DB, id: number): Order {
  requireRole(me(db), 'waiter', 'admin');
  return toOrder(db, findOrder(db, id));
}

export function scan(db: DB, payload: string): { result: ScanResult; order: Order | null } {
  requireRole(me(db), 'waiter', 'admin');
  const qr = parseQr(payload);
  if (!qr || qr.kind !== 'order') return { result: 'invalid', order: null };
  if (qr.restaurantId && qr.restaurantId !== db.settings.restaurantId) return { result: 'other_restaurant', order: null };
  const row = db.orders.find((o) => o.code === qr.code);
  if (!row) return { result: 'invalid', order: null };
  const result: ScanResult = {
    pending_payment: 'unpaid', received: 'not_ready', preparing: 'not_ready', ready: 'ok', served: 'served', cancelled: 'cancelled',
  }[row.status] as ScanResult;
  return { result, order: toOrder(db, row) };
}

/** Notifications du rôle courant + alertes de retard calculées (non stockées). */
export function notifications(db: DB, since?: string): AppNotification[] {
  const u = requireRole(me(db), 'waiter', 'kitchen', 'admin');
  const role: Role = u.role;
  const late = db.settings.rules.lateMinutes;
  const now = Date.now();
  const lateOnes: AppNotification[] = role === 'kitchen' ? [] : db.orders
    .filter((o) => o.status === 'ready' && o.readyAt && now - Date.parse(o.readyAt) > late * 60_000)
    .map((o) => ({
      id: -o.id, type: 'order_late', orderId: o.id,
      message: `Commande #${o.number} attend depuis ${late} minutes — Table ${o.tableNumber}`,
      createdAt: new Date(Date.parse(o.readyAt!) + late * 60_000).toISOString(),
    }));
  return [...db.notifications.filter((n) => role === 'admin' || n.audience.includes(role)), ...lateOnes]
    .filter((n) => !since || n.createdAt > since)
    .sort(byNewest)
    .slice(0, 50)
    .map(({ id, type, message, orderId, createdAt }) => ({ id, type, message, orderId, createdAt }));
}

// ── Cuisine ───────────────────────────────────────────────

export function kitchenOrders(db: DB): KitchenOrder[] {
  requireRole(me(db), 'kitchen', 'admin');
  const now = Date.now();
  return db.orders
    .filter((o) => o.status === 'received' || o.status === 'preparing'
      || (o.status === 'ready' && o.readyAt && now - Date.parse(o.readyAt) < 30 * 60_000))
    .sort((a, b) => (a.paidAt! < b.paidAt! ? -1 : 1))
    .map(toKitchen);
}

export function kitchenOrder(db: DB, id: number): KitchenOrder {
  requireRole(me(db), 'kitchen', 'admin');
  const o = findOrder(db, id);
  if (!o.paidAt || o.status === 'cancelled' || o.status === 'pending_payment') fail(404, 'Commande introuvable.');
  return toKitchen(o);
}

const prepTimes = (os: OrderRow[]) => os.filter((o) => o.startedAt && o.readyAt).map((o) => minutesBetween(o.startedAt!, o.readyAt!));

export function kitchenStats(db: DB) {
  requireRole(me(db), 'kitchen', 'admin');
  const today = dayStart();
  return { avgPrepMinutes: avg(prepTimes(db.orders.filter((o) => o.readyAt && Date.parse(o.readyAt) >= today))) };
}

// ── Admin ─────────────────────────────────────────────────

const admin = (db: DB) => requireRole(me(db), 'admin');
const paidIn = (db: DB, from: number, to = Infinity) =>
  db.orders.filter((o) => o.paidAt && o.status !== 'cancelled' && Date.parse(o.paidAt) >= from && Date.parse(o.paidAt) < to);
const sum = (os: OrderRow[]) => os.reduce((n, o) => n + o.total, 0);

function topItems(os: OrderRow[]): TopItem[] {
  const m = new Map<number, TopItem>();
  for (const o of os) for (const l of o.items) {
    const t = m.get(l.itemId) ?? { itemId: l.itemId, name: l.name, quantity: 0, revenue: 0 };
    m.set(l.itemId, { ...t, quantity: t.quantity + l.quantity, revenue: t.revenue + l.total });
  }
  return [...m.values()].sort((a, b) => b.quantity - a.quantity);
}

export function dashboard(db: DB): Dashboard {
  admin(db);
  const today = dayStart();
  const counts = { pending_payment: 0, received: 0, preparing: 0, ready: 0, served: 0, cancelled: 0 } as Dashboard['counts'];
  for (const o of db.orders) {
    const live = o.status === 'received' || o.status === 'preparing' || o.status === 'ready';
    if (live || Date.parse(o.createdAt) >= today) counts[o.status]++;
  }
  const items = db.items.filter((i) => !i.deleted);
  const todayOrders = paidIn(db, today);
  return {
    revenueToday: sum(todayOrders),
    revenueWeek: sum(paidIn(db, dayStart(-6))),
    ordersToday: todayOrders.length,
    counts,
    lowStock: items.filter((i) => i.stock > 0 && i.stock <= i.alertThreshold).map((i) => toItem(db, i)),
    outOfStock: items.filter((i) => i.stock <= 0).map((i) => toItem(db, i)),
    avgPrepMinutes: avg(prepTimes(todayOrders)),
    topItems: topItems(todayOrders).slice(0, 5),
  };
}

export function items(db: DB, q: { q?: string; categoryId?: number; available?: boolean; lowStock?: boolean } = {}): MenuItem[] {
  admin(db);
  const text = q.q?.trim().toLowerCase();
  return db.items
    .filter((i) => !i.deleted
      && (!text || i.name.toLowerCase().includes(text))
      && (q.categoryId === undefined || i.categoryId === q.categoryId)
      && (q.available === undefined || i.available === q.available)
      && (!q.lowStock || i.stock <= i.alertThreshold))
    .sort((a, b) => a.position - b.position)
    .map((i) => toItem(db, i));
}

export function item(db: DB, id: number): MenuItem {
  admin(db);
  return toItem(db, db.items.find((i) => i.id === id && !i.deleted) ?? fail(404, 'Article introuvable.'));
}

export const categories = (db: DB) => menu(db).categories;

export function stockMovements(db: DB, q: { itemId?: number; type?: StockMovementType; from?: string; to?: string } = {}): StockMovement[] {
  admin(db);
  return db.movements
    .filter((m) => (q.itemId === undefined || m.itemId === q.itemId)
      && (!q.type || m.type === q.type)
      && (!q.from || m.createdAt >= q.from)
      && (!q.to || m.createdAt <= q.to))
    .sort(byNewest)
    .slice(0, 500);
}

export function users(db: DB, q: { role?: Role; q?: string } = {}): User[] {
  admin(db);
  const text = q.q?.trim().toLowerCase();
  return db.users
    .filter((u) => (!q.role || u.role === q.role)
      && (!text || `${u.name} ${u.email ?? ''} ${u.phone ?? ''}`.toLowerCase().includes(text)))
    .map(publicUser);
}

export function adminTables(db: DB): DiningTable[] {
  admin(db);
  return [...db.tables].sort((a, b) => a.number - b.number).map(withState(db));
}

export function payments(db: DB, q: { status?: PaymentStatus; method?: PaymentMethod; from?: string; to?: string; q?: string } = {}): Payment[] {
  admin(db);
  const text = q.q?.trim().toLowerCase().replace(/^#/, '');
  return db.payments
    .filter((p) => (!q.status || p.status === q.status)
      && (!q.method || p.method === q.method)
      && (!q.from || p.createdAt >= q.from)
      && (!q.to || p.createdAt <= q.to)
      && (!text || `${p.reference} ${p.orderNumber}`.toLowerCase().includes(text)))
    .sort(byNewest)
    .slice(0, 500);
}

export function invoices(db: DB, q: { q?: string; from?: string; to?: string } = {}): Invoice[] {
  admin(db);
  const text = q.q?.trim().toLowerCase().replace(/^#/, '');
  return db.invoices
    .filter((i) => (!q.from || i.createdAt >= q.from)
      && (!q.to || i.createdAt <= q.to)
      && (!text || `${i.number} ${i.orderNumber}`.toLowerCase().includes(text)))
    .sort(byNewest)
    .slice(0, 500);
}

export function invoice(db: DB, id: number): InvoiceDoc {
  admin(db);
  return invoiceDoc(db, db.invoices.find((i) => i.id === id) ?? fail(404, 'Facture introuvable.'));
}

export function reports(db: DB, period: ReportPeriod): Reports {
  admin(db);
  const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;
  const from = dayStart(1 - days);
  const os = paidIn(db, from);
  const revenue = sum(os);

  const sales = period === 'day'
    ? Array.from({ length: 24 }, (_, h) => from + h * 3_600_000)
      .map((t) => ({ t, os: os.filter((o) => Date.parse(o.paidAt!) >= t && Date.parse(o.paidAt!) < t + 3_600_000) }))
    : Array.from({ length: days }, (_, k) => dayStart(1 - days + k))
      .map((t) => ({ t, os: os.filter((o) => sameDay(o.paidAt!, t)) }));

  const ranked = topItems(os);
  const sold = new Set(ranked.map((r) => r.itemId));
  const unsold: TopItem[] = db.items.filter((i) => !i.deleted && !sold.has(i.id))
    .map((i) => ({ itemId: i.id, name: i.name, quantity: 0, revenue: 0 }));

  const catOf = new Map(db.items.map((i) => [i.id, i.categoryId]));
  const cats = new Map<number, { name: string; quantity: number; revenue: number }>();
  for (const t of ranked) {
    const cid = catOf.get(t.itemId) ?? -1;
    const name = db.categories.find((c) => c.id === cid)?.name ?? 'Autres';
    const c = cats.get(cid) ?? { name, quantity: 0, revenue: 0 };
    cats.set(cid, { name, quantity: c.quantity + t.quantity, revenue: c.revenue + t.revenue });
  }

  const late = db.settings.rules.lateMinutes;
  const served = os.filter((o) => o.readyAt && o.servedAt);
  const fromIso = new Date(from).toISOString();
  const moves = db.movements.filter((m) => m.createdAt >= fromIso);
  const byItem = (type: StockMovementType) => {
    const m = new Map<string, number>();
    for (const x of moves) if (x.type === type) m.set(x.itemName, (m.get(x.itemName) ?? 0) - x.delta);
    return [...m].map(([name, quantity]) => ({ name, quantity })).sort((a, b) => b.quantity - a.quantity);
  };
  const consumption = byItem('order');

  return {
    period,
    sales: sales.map(({ t, os: o }) => ({ date: new Date(t).toISOString(), revenue: sum(o), orders: o.length })),
    revenue,
    orders: os.length,
    avgBasket: os.length ? Math.round(revenue / os.length) : 0,
    topItems: ranked.slice(0, 5),
    flopItems: [...unsold, ...[...ranked].reverse()].slice(0, 5),
    topCategories: [...cats.values()].sort((a, b) => b.revenue - a.revenue),
    avgPrepMinutes: avg(prepTimes(os)),
    avgServeMinutes: avg(served.map((o) => minutesBetween(o.readyAt!, o.servedAt!))),
    cancelled: db.orders.filter((o) => o.status === 'cancelled' && o.cancelledAt && o.cancelledAt >= fromIso).length,
    late: served.filter((o) => minutesBetween(o.readyAt!, o.servedAt!) > late).length,
    stock: {
      consumption,
      losses: byItem('loss'),
      outOfStock: db.items.filter((i) => !i.deleted && i.stock <= 0).length,
      highRotation: consumption.slice(0, 5),
    },
  };
}

export function settings(db: DB): Settings {
  admin(db);
  return { ...db.settings, cinetpayConfigured: false, demoPayments: true };
}
