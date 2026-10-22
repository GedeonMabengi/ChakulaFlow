// Contrat HTTP : chaque fonction = un endpoint que `server/` implémente à l'identique.
// Auth : en-tête `Authorization: Bearer <token>` (optionnel pour les routes publiques).
// Erreurs : statut HTTP != 2xx avec corps `{ error: string }` (message FR lisible) -> ApiError.
import Constants from 'expo-constants';
import type {
  AppNotification, CartLine, Category, Dashboard, DiningTable, Invoice, InvoiceDoc, KitchenOrder,
  MenuItem, Order, OrderStatus, OrderSource, Payment, PaymentMethod, PaymentStatus, PublicSettings,
  ReportPeriod, Reports, Role, ScanResult, Settings, StockMovement, StockMovementType, User,
} from './types';

export const API_URL: string =
  process.env.EXPO_PUBLIC_API_URL ?? (Constants.expoConfig?.extra?.apiUrl as string) ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let token: string | null = null;
export const setApiToken = (t: string | null) => { token = t; };

type Query = Record<string, string | number | boolean | undefined | null>;

async function req<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  const qs = query
    ? Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Connexion au serveur impossible. Vérifiez votre réseau.');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Une erreur est survenue.');
  return data as T;
}

const get = <T>(p: string, q?: Query) => req<T>('GET', p, undefined, q);
const post = <T>(p: string, b?: unknown) => req<T>('POST', p, b ?? {});
const patch = <T>(p: string, b: unknown) => req<T>('PATCH', p, b);
const del = <T = null>(p: string) => req<T>('DELETE', p);

type AuthResponse = { token: string; user: User };

export const api = {
  // ── Auth ───────────────────────────────────────────────
  /** identifier = email ou téléphone. */
  login: (identifier: string, password: string) => post<AuthResponse>('/auth/login', { identifier, password }),
  register: (b: { name: string; phone?: string; email?: string; password: string }) =>
    post<AuthResponse>('/auth/register', b),
  me: () => get<User>('/auth/me'),
  logout: () => post<null>('/auth/logout'),
  forgotPassword: (identifier: string) => post<{ ok: true }>('/auth/forgot', { identifier }),

  // ── Public ─────────────────────────────────────────────
  publicSettings: () => get<PublicSettings>('/settings/public'),
  /** Catégories triées + articles actifs (y compris indisponibles, à afficher grisés). `favorite` si connecté. */
  menu: () => get<{ categories: Category[]; items: MenuItem[] }>('/menu'),
  toggleFavorite: (itemId: number) => post<{ favorite: boolean }>(`/menu/${itemId}/favorite`),
  /** Tables actives, triées par numéro. */
  tables: () => get<DiningTable[]>('/tables'),
  /** Résout le token d'un QR de table. 404 si inconnu/inactif. */
  tableByQr: (token: string) => get<DiningTable>(`/tables/qr/${encodeURIComponent(token)}`),

  // ── Commande client ────────────────────────────────────
  /** Crée la commande en `pending_payment`. Vérifie dispo + stock. Auth optionnelle (rattache le client). */
  createOrder: (b: { items: CartLine[]; tableNumber: number; note?: string }) => post<Order>('/orders', b),
  /** Accès public par code secret (QR de commande). Si paiement CinetPay en attente, le serveur revérifie chez le prestataire. */
  orderByCode: (code: string) => get<Order>(`/orders/by-code/${code}`),
  /** Lance le paiement en ligne. checkoutUrl = page CinetPay ; null en mode démo. */
  payOrder: (code: string, method: Extract<PaymentMethod, 'mobile_money' | 'card'>) =>
    post<{ paymentId: number; checkoutUrl: string | null }>(`/orders/by-code/${code}/pay`, { method }),
  /** Mode démo uniquement (403 si CinetPay est configuré). */
  simulatePayment: (paymentId: number, outcome: 'success' | 'failed') =>
    post<Order>(`/payments/${paymentId}/simulate`, { outcome }),
  /** Le client a abandonné la page de paiement. */
  cancelPayment: (paymentId: number) => post<Order>(`/payments/${paymentId}/cancel`),
  /** Changement de table tant que la commande n'est pas servie/annulée. */
  changeTableByCode: (code: string, tableNumber: number) =>
    post<Order>(`/orders/by-code/${code}/table`, { tableNumber }),
  /** 404 tant que la commande n'est pas payée. */
  invoiceByCode: (code: string) => get<InvoiceDoc>(`/orders/by-code/${code}/invoice`),
  /** Client connecté : ses commandes, plus récentes d'abord. */
  myOrders: () => get<Order[]>('/me/orders'),

  // ── Personnel (waiter | admin) ─────────────────────────
  orders: (q?: {
    status?: OrderStatus; q?: string; date?: string; tableNumber?: number; waiterId?: number;
    method?: PaymentMethod; source?: OrderSource; paid?: boolean;
  }) => get<Order[]>('/orders', q),
  order: (id: number) => get<Order>(`/orders/${id}`),
  /** Commande assistée : créée ET payée en une transaction (même moteur stock). */
  createAssistedOrder: (b: {
    items: CartLine[]; tableNumber: number; customerName?: string; customerPhone?: string; note?: string;
    payment: { method: Extract<PaymentMethod, 'cash' | 'other'>; amountReceived?: number };
  }) => post<Order>('/orders/assisted', b),
  /** Ajout d'articles ; le supplément est encaissé via `payment` (paiement complémentaire). */
  addOrderItems: (id: number, b: {
    items: CartLine[]; payment: { method: Extract<PaymentMethod, 'cash' | 'other'>; amountReceived?: number };
  }) => post<Order>(`/orders/${id}/items`, b),
  changeTable: (id: number, tableNumber: number) => post<Order>(`/orders/${id}/table`, { tableNumber }),
  /** 409 si non payée / pas prête / déjà servie. */
  serveOrder: (id: number) => post<Order>(`/orders/${id}/serve`),
  /** Remet le stock et rembourse le paiement si payé. */
  cancelOrder: (id: number, reason: string) => post<Order>(`/orders/${id}/cancel`, { reason }),
  /** payload = contenu brut du QR scanné. */
  scanOrder: (payload: string) => post<{ result: ScanResult; order: Order | null }>('/orders/scan', { payload }),
  /** Notifications du rôle courant (waiter | kitchen | admin), plus récentes d'abord, max 50. */
  notifications: (since?: string) => get<AppNotification[]>('/notifications', { since }),

  // ── Cuisine (kitchen | admin) ──────────────────────────
  /** Commandes payées : received, preparing, et ready des 30 dernières minutes. */
  kitchenOrders: () => get<KitchenOrder[]>('/kitchen/orders'),
  kitchenOrder: (id: number) => get<KitchenOrder>(`/kitchen/orders/${id}`),
  startOrder: (id: number) => post<KitchenOrder>(`/kitchen/orders/${id}/start`),
  readyOrder: (id: number) => post<KitchenOrder>(`/kitchen/orders/${id}/ready`),
  /** Signale un problème sur un article -> notification serveur. */
  reportIssue: (id: number, orderItemId: number, message: string) =>
    post<KitchenOrder>(`/kitchen/orders/${id}/items/${orderItemId}/issue`, { message }),
  /** Temps moyen de préparation du jour (min). */
  kitchenStats: () => get<{ avgPrepMinutes: number | null }>('/kitchen/stats'),

  // ── Admin ──────────────────────────────────────────────
  dashboard: () => get<Dashboard>('/admin/dashboard'),

  items: (q?: { q?: string; categoryId?: number; available?: boolean; lowStock?: boolean }) =>
    get<MenuItem[]>('/admin/items', q),
  item: (id: number) => get<MenuItem>(`/admin/items/${id}`),
  createItem: (b: Omit<MenuItem, 'id' | 'favorite'>) => post<MenuItem>('/admin/items', b),
  updateItem: (id: number, b: Partial<Omit<MenuItem, 'id' | 'favorite'>>) => patch<MenuItem>(`/admin/items/${id}`, b),
  deleteItem: (id: number) => del(`/admin/items/${id}`),
  /** Image en base64 (sans préfixe data:). Max 5 Mo. Retourne une URL absolue. */
  upload: (b: { data: string; mime: string }) => post<{ url: string }>('/admin/uploads', b),

  categories: () => get<Category[]>('/categories'),
  createCategory: (name: string) => post<Category>('/admin/categories', { name }),
  updateCategory: (id: number, name: string) => patch<Category>(`/admin/categories/${id}`, { name }),
  /** 409 si la catégorie contient des articles. */
  deleteCategory: (id: number) => del(`/admin/categories/${id}`),
  reorderCategories: (ids: number[]) => post<Category[]>('/admin/categories/reorder', { ids }),

  /** delta signé. Met aussi à jour MenuItem.stock. */
  adjustStock: (itemId: number, b: { delta: number; type: Exclude<StockMovementType, 'order' | 'cancel'>; reason?: string }) =>
    post<MenuItem>(`/admin/stock/${itemId}/adjust`, b),
  stockMovements: (q?: { itemId?: number; type?: StockMovementType; from?: string; to?: string }) =>
    get<StockMovement[]>('/admin/stock/movements', q),

  users: (q?: { role?: Role; q?: string }) => get<User[]>('/admin/users', q),
  createUser: (b: { name: string; email?: string; phone?: string; role: Role; password: string }) =>
    post<User>('/admin/users', b),
  updateUser: (id: number, b: Partial<Pick<User, 'name' | 'email' | 'phone' | 'role' | 'active'>>) =>
    patch<User>(`/admin/users/${id}`, b),
  deleteUser: (id: number) => del(`/admin/users/${id}`),
  resetPassword: (id: number) => post<{ temporaryPassword: string }>(`/admin/users/${id}/reset-password`),

  /** Toutes les tables (actives ou non) avec leur état calculé. */
  adminTables: () => get<DiningTable[]>('/admin/tables'),
  createTable: (number: number) => post<DiningTable>('/admin/tables', { number }),
  updateTable: (id: number, b: Partial<Pick<DiningTable, 'number' | 'active'>>) => patch<DiningTable>(`/admin/tables/${id}`, b),
  deleteTable: (id: number) => del(`/admin/tables/${id}`),
  /** Nouveau token : l'ancien QR imprimé ne fonctionne plus. */
  regenerateTableQr: (id: number) => post<DiningTable>(`/admin/tables/${id}/qr`),

  payments: (q?: { status?: PaymentStatus; method?: PaymentMethod; from?: string; to?: string; q?: string }) =>
    get<Payment[]>('/admin/payments', q),
  refundPayment: (id: number) => post<Payment>(`/admin/payments/${id}/refund`),

  invoices: (q?: { q?: string; from?: string; to?: string }) => get<Invoice[]>('/admin/invoices', q),
  invoice: (id: number) => get<InvoiceDoc>(`/admin/invoices/${id}`),

  reports: (period: ReportPeriod) => get<Reports>('/admin/reports', { period }),

  settings: () => get<Settings>('/admin/settings'),
  updateSettings: (b: Partial<Omit<Settings, 'restaurantId' | 'cinetpayConfigured' | 'demoPayments'>>) =>
    patch<Settings>('/admin/settings', b),
};
