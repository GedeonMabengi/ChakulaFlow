import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { api as http, onApiUnauthorized, setApiToken } from './api';
import { AuthSession } from './auth-session';
import { SESSION_KEY } from './config';
import type { Live } from './local-data';
import { QueryCache } from './query-cache';
import { secure } from './storage';

const cache = new QueryCache();
const session = new AuthSession({
  read: () => secure.get(SESSION_KEY),
  write: (token) => token ? secure.set(SESSION_KEY, token) : secure.del(SESSION_KEY),
  me: http.me, setToken: setApiToken, clearCache: () => cache.clearSession(),
});
onApiUnauthorized(session.unauthorized);

const mutations = new Set<keyof typeof http>([
  'toggleFavorite', 'createOrder', 'payOrder', 'simulatePayment', 'cancelPayment', 'changeTableByCode',
  'createAssistedOrder', 'addOrderItems', 'changeTable', 'serveOrder', 'cancelOrder', 'startOrder', 'readyOrder', 'reportIssue',
  'createItem', 'updateItem', 'deleteItem', 'createCategory', 'updateCategory', 'deleteCategory', 'reorderCategories',
  'adjustStock', 'createUser', 'updateUser', 'deleteUser', 'resetPassword', 'createTable', 'updateTable', 'deleteTable',
  'regenerateTableQr', 'refundPayment', 'updateSettings',
]);

const liveApi = new Proxy(http, {
  get(target, property: keyof typeof http) {
    const method = target[property];
    if (!mutations.has(property)) return method;
    return async (...args: unknown[]) => {
      const result = await (method as (...values: unknown[]) => Promise<unknown>)(...args);
      cache.invalidate();
      return result;
    };
  },
});

export const api: typeof http = {
  ...liveApi,
  login: (identifier, password) => session.login(() => http.login(identifier, password)),
  register: (body) => session.login(() => http.register(body)),
  logout: async () => {
    // fetch capture le jeton avant que clear() ne le retire ; une panne n'empêche pas la déconnexion locale.
    const remote = http.logout().catch(() => null);
    await session.clear();
    await remote;
    return null;
  },
};

const useSession = () => useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
export const useCurrentUser = () => useSession().user;
export const useAuthReady = () => useSession().ready;

/** Appelé une seule fois par la racine : restauration du token et pause réseau en arrière-plan. */
export function useHydrated() {
  const state = useSession();
  useEffect(() => {
    void session.restore();
    let active = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    cache.setActive(active);
    const interval = setInterval(() => { if (active) void session.refresh(); }, 5000);
    const subscription = AppState.addEventListener('change', (next) => {
      active = next === 'active';
      cache.setActive(active);
      if (active) void session.refresh();
    });
    return () => { clearInterval(interval); subscription.remove(); cache.setActive(false); };
  }, []);
  return state.ready;
}

function useRemote<T>(name: string, args: unknown, read: () => Promise<T>, enabled = true, isPublic = false): Live<T> {
  const { epoch } = useSession();
  const key = `${isPublic ? 'public' : `session:${epoch}`}:${name}:${JSON.stringify(args ?? null)}`;
  // La clé sérialise tous les arguments ; ne pas relancer pour un simple objet de filtres recréé au rendu.
  const resource = useMemo(() => cache.get(key, read), [key]);
  const subscribe = useMemo(() => enabled ? resource.subscribe : () => () => {}, [resource, enabled]);
  const state = useSyncExternalStore(subscribe, resource.getSnapshot, resource.getSnapshot);
  return useMemo(() => ({
    ...state, loading: enabled && state.loading,
    refresh: () => { if (enabled) void resource.refresh(); },
    reload: () => { if (enabled) void resource.refresh(); },
  }), [state, resource, enabled]);
}

export const usePublicSettings = () => useRemote('publicSettings', null, http.publicSettings, true, true);
export const useMenu = () => useRemote('menu', null, http.menu);
export const useTables = () => useRemote('tables', null, http.tables, true, true);
export const useTable = (id: number) => useRemote('table', id, async () => {
  const table = (await http.tables()).find((t) => t.id === id);
  if (!table) throw new Error('Table introuvable.');
  return table;
}, id > 0, true);
export const useTableByQr = (token: string) => useRemote('tableByQr', token, () => http.tableByQr(token), !!token, true);
export const useOrderByCode = (code: string) => useRemote('orderByCode', code, () => http.orderByCode(code), !!code);
export const useInvoiceByCode = (code: string) => useRemote('invoiceByCode', code, () => http.invoiceByCode(code), !!code);
export const useMyOrders = () => {
  const user = useCurrentUser();
  return useRemote('myOrders', null, http.myOrders, !!user);
};
export const useOrders = (q?: Parameters<typeof http.orders>[0]) => useRemote('orders', q, () => http.orders(q));
export const useOrder = (id: number) => useRemote('order', id, () => http.order(id), id > 0);
export const useNotificationFeed = (since?: string) => useRemote('notifications', since, () => http.notifications(since));
export const useKitchenOrders = () => useRemote('kitchenOrders', null, http.kitchenOrders);
export const useKitchenOrder = (id: number) => useRemote('kitchenOrder', id, () => http.kitchenOrder(id), id > 0);
export const useKitchenStats = () => useRemote('kitchenStats', null, http.kitchenStats);
export const useDashboard = () => useRemote('dashboard', null, http.dashboard);
export const useItems = (q?: Parameters<typeof http.items>[0]) => useRemote('items', q, () => http.items(q));
export const useItem = (id: number) => useRemote('item', id, () => http.item(id), id > 0);
export const useCategories = () => useRemote('categories', null, http.categories, true, true);
export const useStockMovements = (q?: Parameters<typeof http.stockMovements>[0]) => useRemote('stockMovements', q, () => http.stockMovements(q));
export const useUsers = (q?: Parameters<typeof http.users>[0]) => useRemote('users', q, () => http.users(q));
export const useAdminTables = () => useRemote('adminTables', null, http.adminTables);
export const usePayments = (q?: Parameters<typeof http.payments>[0]) => useRemote('payments', q, () => http.payments(q));
export const useInvoices = (q?: Parameters<typeof http.invoices>[0]) => useRemote('invoices', q, () => http.invoices(q));
export const useInvoice = (id: number) => useRemote('invoice', id, () => http.invoice(id), id > 0);
export const useReports = (period: Parameters<typeof http.reports>[0]) => useRemote('reports', period, () => http.reports(period));
export const useSettings = () => useRemote('settings', null, http.settings);
