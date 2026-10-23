// Point d'entrée unique des écrans pour les données (phase locale, zéro réseau).
// - `api` : mêmes signatures que `./api.ts` (HTTP) -> bascule backend = changer l'implémentation ici.
// - `use*` : lectures réactives (Zustand), même forme de retour que l'ancien `useQuery`.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import type { api as HttpApi } from './api';
import type { ReportPeriod, Role, StockMovementType, PaymentMethod, PaymentStatus, User } from './types';
import { resetDb, tx, useDb } from './store/db';
import * as E from './store/engine';
import * as V from './store/views';
import { AppError, DB, Draft, fail } from './store/schema';

export { AppError as ApiError };
export { useHydrated } from './store/db';
/** Comptes de démo (connexion rapide sur l'écran personnel). */
export { DEMO_ACCOUNTS } from './mock/seed';

type Api = typeof HttpApi;

const db = () => useDb.getState();
const me = (d: Draft) => V.me(d.db);

export const api: Api = {
  // ── Auth ──
  login: async (identifier, password) => ({ token: 'local', user: V.publicUser(tx((d) => E.login(d, identifier, password))) }),
  register: async (b) => ({ token: 'local', user: V.publicUser(tx((d) => E.register(d, b))) }),
  me: async () => V.publicUser(V.me(db()) ?? fail(401, 'Session expirée.')),
  logout: async () => { tx(E.logout); return null; },
  // ponytail: pas d'envoi réel en phase locale ; brancher email/SMS avec le backend.
  forgotPassword: async () => ({ ok: true as const }),

  // ── Public ──
  publicSettings: async () => V.publicSettings(db()),
  menu: async () => V.menu(db()),
  toggleFavorite: async (itemId) => ({ favorite: tx((d) => E.toggleFavorite(d, me(d), itemId)) }),
  tables: async () => V.tables(db()),
  tableByQr: async (token) => V.tableByQr(db(), token),

  // ── Commande client ──
  createOrder: async (b) => {
    const id = tx((d) => E.createOrder(d, me(d), b));
    return V.toOrder(db(), db().orders.find((o) => o.id === id)!);
  },
  orderByCode: async (code) => V.orderByCode(db(), code),
  /** Paiement simulé : pas de page prestataire, l'écran propose la simulation. */
  payOrder: async (code, method) => ({ paymentId: tx((d) => E.payOrder(d, code, method)), checkoutUrl: null }),
  simulatePayment: async (paymentId, outcome) => byId(tx((d) => E.settlePayment(d, paymentId, outcome))),
  cancelPayment: async (paymentId) => byId(tx((d) => E.settlePayment(d, paymentId, 'cancelled'))),
  changeTableByCode: async (code, tableNumber) => {
    tx((d) => E.changeTable(d, me(d), E.orderIdByCode(d, code), tableNumber));
    return V.orderByCode(db(), code);
  },
  invoiceByCode: async (code) => V.invoiceByCode(db(), code),
  myOrders: async () => V.myOrders(db()),

  // ── Personnel ──
  orders: async (q) => V.orders(db(), q),
  order: async (id) => V.order(db(), id),
  createAssistedOrder: async (b) => V.order(db(), tx((d) => E.createAssistedOrder(d, me(d), b))),
  addOrderItems: async (id, b) => { tx((d) => E.addOrderItems(d, me(d), id, b)); return V.order(db(), id); },
  changeTable: async (id, n) => { tx((d) => E.changeTable(d, me(d), id, n)); return V.order(db(), id); },
  serveOrder: async (id) => { tx((d) => E.serveOrder(d, me(d), id)); return V.order(db(), id); },
  cancelOrder: async (id, reason) => { tx((d) => E.cancelOrder(d, me(d), id, reason)); return V.order(db(), id); },
  scanOrder: async (payload) => V.scan(db(), payload),
  notifications: async (since) => V.notifications(db(), since),

  // ── Cuisine ──
  kitchenOrders: async () => V.kitchenOrders(db()),
  kitchenOrder: async (id) => V.kitchenOrder(db(), id),
  startOrder: async (id) => { tx((d) => E.startOrder(d, me(d), id)); return V.kitchenOrder(db(), id); },
  readyOrder: async (id) => { tx((d) => E.readyOrder(d, me(d), id)); return V.kitchenOrder(db(), id); },
  reportIssue: async (id, orderItemId, message) => {
    tx((d) => E.reportIssue(d, me(d), id, orderItemId, message));
    return V.kitchenOrder(db(), id);
  },
  kitchenStats: async () => V.kitchenStats(db()),

  // ── Admin ──
  dashboard: async () => V.dashboard(db()),
  items: async (q) => V.items(db(), q),
  item: async (id) => V.item(db(), id),
  createItem: async (b) => V.item(db(), tx((d) => E.createItem(d, me(d), b))),
  updateItem: async (id, b) => { tx((d) => E.updateItem(d, me(d), id, b)); return V.item(db(), id); },
  deleteItem: async (id) => { tx((d) => E.deleteItem(d, me(d), id)); return null; },
  upload: async ({ data, mime }) => {
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) fail(400, "Format d'image non pris en charge (JPEG, PNG ou WebP).");
    if (data.length > 7_000_000) fail(400, 'Image trop lourde (5 Mo maximum).');
    if (Platform.OS === 'web' || !FileSystem.documentDirectory) return { url: `data:${mime};base64,${data}` };
    const uri = `${FileSystem.documentDirectory}menu-${Date.now()}.${mime.split('/')[1]}`;
    await FileSystem.writeAsStringAsync(uri, data, { encoding: FileSystem.EncodingType.Base64 });
    return { url: uri };
  },

  categories: async () => V.categories(db()),
  createCategory: async (name) => {
    const id = tx((d) => E.createCategory(d, me(d), name));
    return V.categories(db()).find((c) => c.id === id)!;
  },
  updateCategory: async (id, name) => {
    tx((d) => E.updateCategory(d, me(d), id, name));
    return V.categories(db()).find((c) => c.id === id)!;
  },
  deleteCategory: async (id) => { tx((d) => E.deleteCategory(d, me(d), id)); return null; },
  reorderCategories: async (ids) => { tx((d) => E.reorderCategories(d, me(d), ids)); return V.categories(db()); },

  adjustStock: async (itemId, b) => { tx((d) => E.adjustStock(d, me(d), itemId, b)); return V.item(db(), itemId); },
  stockMovements: async (q) => V.stockMovements(db(), q),

  users: async (q) => V.users(db(), q),
  createUser: async (b) => userById(tx((d) => E.createUser(d, me(d), b))),
  updateUser: async (id, b) => { tx((d) => E.updateUser(d, me(d), id, b)); return userById(id); },
  deleteUser: async (id) => { tx((d) => E.deleteUser(d, me(d), id)); return null; },
  resetPassword: async (id) => ({ temporaryPassword: tx((d) => E.resetPassword(d, me(d), id)) }),

  adminTables: async () => V.adminTables(db()),
  createTable: async (number) => tableById(tx((d) => E.createTable(d, me(d), number))),
  updateTable: async (id, b) => { tx((d) => E.updateTable(d, me(d), id, b)); return tableById(id); },
  deleteTable: async (id) => { tx((d) => E.deleteTable(d, me(d), id)); return null; },
  regenerateTableQr: async (id) => { tx((d) => E.regenerateTableQr(d, me(d), id)); return tableById(id); },

  payments: async (q) => V.payments(db(), q),
  refundPayment: async (id) => {
    tx((d) => E.refundPayment(d, me(d), id));
    return V.payments(db()).find((p) => p.id === id)!;
  },

  invoices: async (q) => V.invoices(db(), q),
  invoice: async (id) => V.invoice(db(), id),
  reports: async (period) => V.reports(db(), period),
  settings: async () => V.settings(db()),
  updateSettings: async (b) => { tx((d) => E.updateSettings(d, me(d), b)); return V.settings(db()); },
};

function byId(orderId: number) {
  return V.toOrder(db(), db().orders.find((o) => o.id === orderId)!);
}
const userById = (id: number) => V.users(db()).find((u) => u.id === id) ?? fail(404, 'Utilisateur introuvable.');
const tableById = (id: number) => V.adminTables(db()).find((t) => t.id === id) ?? fail(404, 'Table introuvable.');

/** Debug : remet toutes les données de démo à zéro (les 4 rôles partagent la même base). */
export function resetSeed() {
  resetDb();
  // Mémoire invité (components/client/guestOrders) : ses codes n'existent plus après le reset.
  AsyncStorage.multiRemove(['chakula.guestOrders', 'chakula.lastTable']).catch(() => {});
}

// ── Lectures réactives ────────────────────────────────────

export type Live<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
  refreshing: boolean;
  /** Sans effet en local (données déjà à jour) ; conservés pour la compatibilité backend. */
  refresh: () => void;
  reload: () => void;
};

const noop = () => {};

/** Se recalcule à chaque écriture du store. La racine attend l'hydratation, donc jamais de `loading` ici. */
function useLive<T>(read: (db: DB) => T, deps: unknown[]): Live<T> {
  const state = useDb();
  return useMemo(() => {
    try {
      return { data: read(state), error: null, loading: false, refreshing: false, refresh: noop, reload: noop };
    } catch (e) {
      return { data: null, error: e instanceof Error ? e.message : 'Erreur', loading: false, refreshing: false, refresh: noop, reload: noop };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, ...deps]);
}

const key = (q: unknown) => JSON.stringify(q ?? null);

/** Utilisateur connecté (null si invité). */
export function useCurrentUser(): User | null {
  const user = useDb((s) => s.users.find((u) => u.id === s.sessionUserId && u.active));
  return useMemo(() => (user ? V.publicUser(user) : null), [user]);
}

export const usePublicSettings = () => useLive(V.publicSettings, []);
export const useMenu = () => useLive(V.menu, []);
export const useTables = () => useLive(V.tables, []);
export const useTable = (id: number) =>
  useLive((s) => V.tables(s).find((t) => t.id === id) ?? fail(404, 'Table introuvable.'), [id]);
export const useTableByQr = (token: string) => useLive((s) => V.tableByQr(s, token), [token]);

export const useOrderByCode = (code: string) => useLive((s) => V.orderByCode(s, code), [code]);
export const useInvoiceByCode = (code: string) => useLive((s) => V.invoiceByCode(s, code), [code]);
export const useMyOrders = () => useLive(V.myOrders, []);

export const useOrders = (q?: V.OrderQuery) => useLive((s) => V.orders(s, q), [key(q)]);
export const useOrder = (id: number) => useLive((s) => V.order(s, id), [id]);
export const useNotificationFeed = (since?: string) => useLive((s) => V.notifications(s, since), [since]);

export const useKitchenOrders = () => useLive(V.kitchenOrders, []);
export const useKitchenOrder = (id: number) => useLive((s) => V.kitchenOrder(s, id), [id]);
export const useKitchenStats = () => useLive(V.kitchenStats, []);

export const useDashboard = () => useLive(V.dashboard, []);
export const useItems = (q?: { q?: string; categoryId?: number; available?: boolean; lowStock?: boolean }) =>
  useLive((s) => V.items(s, q), [key(q)]);
export const useItem = (id: number) => useLive((s) => V.item(s, id), [id]);
export const useCategories = () => useLive(V.categories, []);
export const useStockMovements = (q?: { itemId?: number; type?: StockMovementType; from?: string; to?: string }) =>
  useLive((s) => V.stockMovements(s, q), [key(q)]);
export const useUsers = (q?: { role?: Role; q?: string }) => useLive((s) => V.users(s, q), [key(q)]);
export const useAdminTables = () => useLive(V.adminTables, []);
export const usePayments = (q?: { status?: PaymentStatus; method?: PaymentMethod; from?: string; to?: string; q?: string }) =>
  useLive((s) => V.payments(s, q), [key(q)]);
export const useInvoices = (q?: { q?: string; from?: string; to?: string }) => useLive((s) => V.invoices(s, q), [key(q)]);
export const useInvoice = (id: number) => useLive((s) => V.invoice(s, id), [id]);
export const useReports = (period: ReportPeriod) => useLive((s) => V.reports(s, period), [period]);
export const useSettings = () => useLive(V.settings, []);
