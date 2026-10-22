// Contrat partagé app <-> serveur. Montants en centimes (entiers), dates ISO 8601.

export type Role = 'client' | 'waiter' | 'kitchen' | 'admin';

export type User = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  active: boolean;
  createdAt: string;
};

export type Category = { id: number; name: string; position: number };

export type MenuItem = {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  price: number;
  promoPrice: number | null;
  imageUrl: string | null;
  /** Disponibilité commerciale : le restaurant accepte-t-il les commandes ? */
  available: boolean;
  /** Unités réellement en stock. */
  stock: number;
  alertThreshold: number;
  prepMinutes: number | null;
  position: number;
  /** Présent uniquement pour un client connecté. */
  favorite?: boolean;
};

export type TableState = 'free' | 'occupied' | 'ordering' | 'ready';

export type DiningTable = {
  id: number;
  number: number;
  qrToken: string;
  active: boolean;
  state: TableState;
};

export type OrderStatus = 'pending_payment' | 'received' | 'preparing' | 'ready' | 'served' | 'cancelled';
export type OrderSource = 'client' | 'assisted';
export type PaymentMethod = 'mobile_money' | 'card' | 'cash' | 'other';
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'cancelled' | 'refunded';

export type OrderItem = {
  id: number;
  itemId: number;
  name: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  total: number;
  /** Signalement cuisine (ex. « Article indisponible »), sinon null. */
  issue: string | null;
};

export type OrderEventType =
  | 'created' | 'paid' | 'started' | 'ready' | 'served' | 'cancelled'
  | 'table_changed' | 'items_added' | 'item_issue' | 'payment_failed';

export type OrderEvent = {
  id: number;
  type: OrderEventType;
  /** Libellé prêt à afficher, ex. « Table 10 → Table 15 ». */
  label: string;
  at: string;
  userName: string | null;
};

export type PaymentSummary = {
  id: number;
  method: PaymentMethod;
  provider: 'cinetpay' | 'cash' | 'manual';
  status: PaymentStatus;
  amount: number;
  /** null pour le rôle serveur (info sensible). */
  reference: string | null;
};

export type Order = {
  id: number;
  number: number;
  /** Secret du QR de commande. */
  code: string;
  source: OrderSource;
  status: OrderStatus;
  tableNumber: number;
  customerId: number | null;
  customerName: string | null;
  customerPhone: string | null;
  waiterId: number | null;
  waiterName: string | null;
  note: string | null;
  items: OrderItem[];
  subtotal: number;
  vatRate: number;
  vat: number;
  discount: number;
  total: number;
  /** Dernier paiement (succès en priorité). */
  payment: PaymentSummary | null;
  events: OrderEvent[];
  createdAt: string;
  paidAt: string | null;
  startedAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  cancelledAt: string | null;
};

/** Vue cuisine : aucune donnée client ni financière (moindre privilège). */
export type KitchenOrder = {
  id: number;
  number: number;
  status: Extract<OrderStatus, 'received' | 'preparing' | 'ready'>;
  tableNumber: number;
  source: OrderSource;
  note: string | null;
  items: { id: number; name: string; quantity: number; issue: string | null }[];
  paidAt: string;
  startedAt: string | null;
  readyAt: string | null;
};

export type Payment = PaymentSummary & {
  orderId: number;
  orderNumber: number;
  amountReceived: number | null;
  change: number | null;
  createdAt: string;
};

export type Invoice = {
  id: number;
  /** ex. FAC-2026-1054 */
  number: string;
  orderId: number;
  orderNumber: number;
  total: number;
  createdAt: string;
};

export type InvoiceDoc = {
  invoice: Invoice;
  order: Order;
  restaurant: PublicSettings & { address: string; phone: string; email: string };
};

export type StockMovementType = 'order' | 'restock' | 'adjustment' | 'loss' | 'cancel';

export type StockMovement = {
  id: number;
  itemId: number;
  itemName: string;
  delta: number;
  type: StockMovementType;
  reason: string | null;
  userName: string | null;
  orderNumber: number | null;
  createdAt: string;
};

export type NotificationType =
  | 'new_order' | 'order_ready' | 'table_changed' | 'new_assisted' | 'order_late' | 'item_issue';

export type AppNotification = {
  id: number;
  type: NotificationType;
  message: string;
  orderId: number | null;
  createdAt: string;
};

export type PublicSettings = {
  restaurantId: string;
  restaurantName: string;
  logoUrl: string | null;
  /** Symbole affiché, ex. « $ ». */
  currency: string;
  /** Code ISO pour le prestataire, ex. USD, CDF, XOF. */
  currencyCode: string;
  /** ex. 0.18 */
  vatRate: number;
  paymentMethods: { mobile_money: boolean; card: boolean; cash: boolean; other: boolean };
  /** true quand CinetPay n'est pas configuré : l'écran paiement propose une simulation. */
  demoPayments: boolean;
};

export type Settings = PublicSettings & {
  address: string;
  phone: string;
  email: string;
  hours: string;
  cinetpayConfigured: boolean;
  rules: {
    /** Délai (min) après lequel une commande est en retard. */
    lateMinutes: number;
    /** Annulation autorisée tant que la commande n'est pas en préparation. */
    allowCancelBeforePreparation: boolean;
    waiterCanCancel: boolean;
    waiterCanServeWithoutQr: boolean;
    allowTableChangeUntilServed: boolean;
  };
  notifications: { waiter: boolean; kitchen: boolean; client: boolean; kitchenSound: boolean };
};

export type StatusCounts = Record<OrderStatus, number>;

export type TopItem = { itemId: number; name: string; quantity: number; revenue: number };

export type Dashboard = {
  revenueToday: number;
  revenueWeek: number;
  ordersToday: number;
  counts: StatusCounts;
  lowStock: MenuItem[];
  outOfStock: MenuItem[];
  avgPrepMinutes: number | null;
  topItems: TopItem[];
};

export type ReportPeriod = 'day' | 'week' | 'month';

export type Reports = {
  period: ReportPeriod;
  sales: { date: string; revenue: number; orders: number }[];
  revenue: number;
  orders: number;
  avgBasket: number;
  topItems: TopItem[];
  flopItems: TopItem[];
  topCategories: { name: string; quantity: number; revenue: number }[];
  avgPrepMinutes: number | null;
  avgServeMinutes: number | null;
  cancelled: number;
  late: number;
  stock: {
    consumption: { name: string; quantity: number }[];
    losses: { name: string; quantity: number }[];
    outOfStock: number;
    highRotation: { name: string; quantity: number }[];
  };
};

export type ScanResult =
  | 'ok' | 'invalid' | 'unpaid' | 'not_ready' | 'served' | 'cancelled' | 'other_restaurant';

export type CartLine = { itemId: number; quantity: number };
