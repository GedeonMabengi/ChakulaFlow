// Données de démo (mêmes comptes et menu que le backend). L'historique passe par le vrai moteur, horloge antidatée.
import type { CartLine, Role, Settings } from '../types';
import * as E from '../store/engine';
import { atTime, DB, dayStart, Draft, UserRow } from '../store/schema';

const USERS: [string, string, string | null, Role, string][] = [
  ['Admin', 'admin@chakula.app', null, 'admin', 'admin123'],
  ['Paul Kabeya', 'serveur@chakula.app', '0990000001', 'waiter', 'serveur123'],
  ['Marie M.', 'cuisine@chakula.app', null, 'kitchen', 'cuisine123'],
  ['Jean Dupont', 'jean@exemple.com', null, 'client', 'client123'],
];

export const DEMO_ACCOUNTS = USERS.map(([name, email, , role, password]) => ({ name, email, role, password }));

const CATEGORIES = ['Entrées', 'Plats', 'Accompagnements', 'Boissons', 'Desserts'];

// [catégorie, nom, description, prix (centimes), promo, stock, minutes de préparation]
const ITEMS: [string, string, string, number, number | null, number, number | null][] = [
  ['Entrées', 'Salade fraîcheur', 'Crudités du marché, avocat et vinaigrette au citron vert.', 600, null, 25, 8],
  ['Entrées', 'Samoussas', 'Trois chaussons croustillants au bœuf épicé.', 500, null, 4, 10],
  ['Entrées', 'Brochettes de bœuf', 'Bœuf mariné, grillé au feu de bois, sauce pimentée.', 900, null, 40, 15],
  ['Plats', 'Poulet braisé', 'Poulet fermier mariné puis braisé lentement, servi avec sa sauce.', 1000, null, 60, 20],
  ['Plats', 'Poisson braisé', 'Tilapia entier grillé, oignons et tomates fraîches.', 1500, null, 12, 25],
  ['Plats', 'Liboké de poisson', 'Poisson cuit en feuille de bananier, épices douces.', 1400, null, 8, 30],
  ['Plats', 'Pondu', "Feuilles de manioc mijotées à l'huile de palme.", 800, null, 30, 15],
  ['Plats', 'Pizza Margherita', 'Tomate, mozzarella fondante et basilic frais.', 1200, null, 35, 18],
  ['Accompagnements', 'Frites', 'Pommes de terre fraîches, double cuisson.', 400, null, 80, 8],
  ['Accompagnements', 'Bananes plantain', 'Plantains mûrs dorés à la poêle.', 400, null, 45, 10],
  ['Accompagnements', 'Chikwangue', 'Pain de manioc traditionnel, cuit à la vapeur.', 300, null, 0, null],
  ['Boissons', 'Jus', 'Jus de fruits pressés du jour.', 200, null, 90, 3],
  ['Boissons', 'Bière', 'Bière blonde locale bien fraîche, 65 cl.', 300, null, 60, null],
  ['Boissons', 'Eau minérale', 'Bouteille de 50 cl.', 100, null, 100, null],
  ['Desserts', 'Gâteau au chocolat', 'Fondant au chocolat noir, cœur coulant.', 500, null, 3, 5],
  ['Desserts', 'Salade de fruits', 'Mangue, ananas et papaye de saison.', 400, 350, 18, 5],
];

const POOL = ['Poulet braisé', 'Frites', 'Jus', 'Pizza Margherita', 'Bière', 'Brochettes de bœuf', 'Bananes plantain', 'Eau minérale', 'Pondu', 'Salade fraîcheur'];

const SETTINGS: Settings = {
  restaurantId: 'chakula-main',
  restaurantName: 'Chakula',
  logoUrl: null,
  currency: '$',
  currencyCode: 'USD',
  vatRate: 0.18,
  paymentMethods: { mobile_money: true, card: true, cash: true, other: true },
  demoPayments: true,
  address: '12 avenue du Commerce, Gombe, Kinshasa',
  phone: '+243 990 000 000',
  email: 'bonjour@chakula.app',
  hours: 'Tous les jours, 11 h – 23 h',
  cinetpayConfigured: false,
  rules: {
    lateMinutes: 20,
    allowCancelBeforePreparation: true,
    waiterCanCancel: false,
    waiterCanServeWithoutQr: true,
    allowTableChangeUntilServed: true,
  },
  notifications: { waiter: true, kitchen: true, client: true, kitchenSound: true },
};

const EMPTY: DB = {
  seq: { user: 0, category: 0, item: 0, table: 0, order: 0, orderNumber: 1000, orderItem: 0, event: 0, payment: 0, invoice: 0, movement: 0, notification: 0 },
  users: [], categories: [], items: [], tables: [], orders: [], payments: [], invoices: [], movements: [], notifications: [],
  settings: SETTINGS, favorites: {}, sessionUserId: null,
};

/** QR de table stables d'un reset à l'autre (les QR imprimés restent valides). */
const tableToken = (n: number) => `t${String(n).padStart(2, '0')}${((n * 2654435761) % 4294967296).toString(36)}`;

const MIN = 60_000;

export function buildSeed(): DB {
  const d = new Draft(EMPTY);
  const created = dayStart(-8) + 9 * 60 * MIN;

  atTime(created, () => {
    for (const [name, email, phone, role, password] of USERS) {
      d.w('users').push({ id: d.id('user'), name, email, phone, role, password, active: true, createdAt: new Date(created).toISOString() });
    }
    for (let n = 1; n <= 20; n++) d.w('tables').push({ id: d.id('table'), number: n, qrToken: tableToken(n), active: true });
    CATEGORIES.forEach((name, position) => d.w('categories').push({ id: d.id('category'), name, position }));
  });

  const user = (role: Role) => d.db.users.find((u) => u.role === role) as UserRow;
  const [adminU, waiter, cook, jean] = (['admin', 'waiter', 'kitchen', 'client'] as Role[]).map(user);
  const catId = (name: string) => d.db.categories.find((c) => c.name === name)!.id;
  const itemId = (name: string) => d.db.items.find((i) => i.name === name)!.id;

  atTime(created, () => {
    ITEMS.forEach(([cat, name, description, price, promoPrice, stock, prepMinutes], position) => {
      E.createItem(d, adminU, {
        categoryId: catId(cat), name, description, price, promoPrice, imageUrl: null, available: true,
        stock, alertThreshold: 5, prepMinutes, position,
      });
    });
  });

  let r = 7;
  const rnd = (n: number) => (r = (r * 1103515245 + 12345) % 2147483648) % n;
  const lines = (): CartLine[] =>
    [...new Set(Array.from({ length: 1 + rnd(3) }, () => POOL[rnd(POOL.length)]))].map((n) => ({ itemId: itemId(n), quantity: 1 + rnd(3) }));

  /** Place une commande payée (en ligne ou assistée) à l'instant `t`. */
  const place = (t: number, b: { items: CartLine[]; table: number; assisted?: boolean; customer?: UserRow | null }) =>
    atTime(t, () => {
      if (b.assisted) {
        return E.createAssistedOrder(d, waiter, { items: b.items, tableNumber: b.table, payment: { method: 'cash' } });
      }
      const id = E.createOrder(d, b.customer ?? null, { items: b.items, tableNumber: b.table });
      const code = d.db.orders.find((o) => o.id === id)!.code;
      E.settlePayment(d, E.payOrder(d, code, rnd(4) ? 'mobile_money' : 'card'), 'success');
      return id;
    });
  const step = (t: number, fn: () => void) => atTime(t, fn);

  // ── 7 derniers jours ──
  for (let day = 7; day >= 1; day--) {
    const start = dayStart(-day);
    const count = 4 + rnd(4);
    for (let k = 0; k < count; k++) {
      const base = start + ((k % 2 ? 19 : 12) * 60 + rnd(150)) * MIN;
      const id = place(base, { items: lines(), table: 1 + rnd(20), assisted: k % 3 === 0, customer: k % 4 === 1 ? jean : null });
      if (day === 4 && k === 1) {
        step(base + 6 * MIN, () => E.cancelOrder(d, adminU, id, 'Client parti avant la préparation'));
        continue;
      }
      const prep = 8 + rnd(18);
      const serveDelay = day === 3 && k === 0 ? 27 : 2 + rnd(10);
      step(base + 3 * MIN, () => E.startOrder(d, cook, id));
      step(base + (3 + prep) * MIN, () => E.readyOrder(d, cook, id));
      step(base + (3 + prep + serveDelay) * MIN, () => E.serveOrder(d, waiter, id));
    }
  }
  step(dayStart(-4) + 10 * 60 * MIN, () => E.adjustStock(d, adminU, itemId('Poulet braisé'), { delta: 20, type: 'restock', reason: 'Livraison du fournisseur' }));
  step(dayStart(-2) + 10 * 60 * MIN, () => E.adjustStock(d, adminU, itemId('Bière'), { delta: -2, type: 'loss', reason: 'Bouteilles cassées' }));
  d.set('notifications', []);

  // ── Aujourd'hui : servie, prête, en préparation, reçue ──
  const now = Date.now();
  const at = (minAgo: number) => Math.max(dayStart(), now - minAgo * MIN);

  const lunch = place(at(180), { items: [{ itemId: itemId('Pondu'), quantity: 1 }, { itemId: itemId('Bière'), quantity: 1 }], table: 3, customer: jean });
  step(at(176), () => E.startOrder(d, cook, lunch));
  step(at(160), () => E.readyOrder(d, cook, lunch));
  step(at(155), () => E.serveOrder(d, waiter, lunch));
  d.set('notifications', []);

  const ready = place(at(32), {
    items: [{ itemId: itemId('Poulet braisé'), quantity: 2 }, { itemId: itemId('Frites'), quantity: 1 }, { itemId: itemId('Jus'), quantity: 2 }],
    table: 10, customer: jean,
  });
  step(at(28), () => E.startOrder(d, cook, ready));
  step(at(6), () => E.readyOrder(d, cook, ready));

  const preparing = place(at(14), { items: [{ itemId: itemId('Pizza Margherita'), quantity: 1 }, { itemId: itemId('Bière'), quantity: 2 }], table: 4, assisted: true });
  step(at(9), () => E.startOrder(d, cook, preparing));

  place(at(3), { items: [{ itemId: itemId('Brochettes de bœuf'), quantity: 2 }, { itemId: itemId('Bananes plantain'), quantity: 1 }], table: 15 });

  return d.next;
}
