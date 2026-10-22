// Forme de la base locale + outils de transaction. Aucune dépendance React ici.
import type {
  AppNotification, Category, DiningTable, Invoice, MenuItem, Order, Payment, Role, Settings, StockMovement, User,
} from '../types';

// ponytail: mots de passe en clair, base locale de démo ; hacher quand le backend reprend l'auth.
export type UserRow = User & { password: string };
export type ItemRow = Omit<MenuItem, 'favorite'> & { deleted: boolean };
export type TableRow = Omit<DiningTable, 'state'>;
export type OrderRow = Omit<Order, 'payment'>;
export type NotificationRow = AppNotification & { audience: Role[] };

export type SeqKey =
  | 'user' | 'category' | 'item' | 'table' | 'order' | 'orderNumber' | 'orderItem' | 'event'
  | 'payment' | 'invoice' | 'movement' | 'notification';

export type DB = {
  seq: Record<SeqKey, number>;
  users: UserRow[];
  categories: Category[];
  items: ItemRow[];
  tables: TableRow[];
  orders: OrderRow[];
  payments: Payment[];
  invoices: Invoice[];
  movements: StockMovement[];
  notifications: NotificationRow[];
  settings: Settings;
  /** userId -> itemIds */
  favorites: Record<string, number[]>;
  sessionUserId: number | null;
};

type Coll = 'users' | 'categories' | 'items' | 'tables' | 'orders' | 'payments' | 'invoices' | 'movements' | 'notifications';

/** Copie paresseuse : un tableau n'est copié qu'au premier `w()`, les autres gardent leur référence (re-rendus ciblés). */
export class Draft {
  next: DB;
  constructor(private base: DB) {
    this.next = { ...base, seq: { ...base.seq } };
  }
  get db(): DB {
    return this.next;
  }
  w<K extends Coll>(k: K): DB[K] {
    if (this.next[k] === this.base[k]) {
      (this.next as unknown as Record<Coll, unknown[]>)[k] = (this.base[k] as unknown[]).slice();
    }
    return this.next[k];
  }
  id(k: SeqKey): number {
    return ++this.next.seq[k];
  }
  set<K extends keyof DB>(k: K, v: DB[K]) {
    this.next[k] = v;
  }
}

/** Remplace l'élément `id` par `fn(élément)` (jamais de mutation en place). */
export function patch<T extends { id: number }>(arr: T[], id: number, fn: (x: T) => T): T {
  const i = arr.findIndex((x) => x.id === id);
  if (i < 0) throw new AppError(404, 'Élément introuvable.');
  arr[i] = fn(arr[i]);
  return arr[i];
}

export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function fail(status: number, message: string): never {
  throw new AppError(status, message);
}

// ── Horloge (le seed antidate l'historique) ───────────────

let frozen: number | null = null;
export const nowMs = () => frozen ?? Date.now();
export const nowIso = () => new Date(nowMs()).toISOString();
export function atTime<T>(ms: number, fn: () => T): T {
  const prev = frozen;
  frozen = ms;
  try {
    return fn();
  } finally {
    frozen = prev;
  }
}

/** Minuit local, décalé de `days` jours. */
export function dayStart(days = 0, from = nowMs()): number {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

const URL_SAFE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const ALNUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// ponytail: Math.random suffit pour une base locale ; passer à expo-crypto si les codes deviennent un vrai secret.
export const token = (n: number, chars = URL_SAFE) =>
  Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
export const reference = () => `TX${token(8, ALNUM)}`;

export const minutesBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 60000;
