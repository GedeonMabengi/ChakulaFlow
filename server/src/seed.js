// Données de démo, uniquement si la base est vide. Les commandes passent par le vrai moteur puis sont antidatées.
import { all, one, run, tx } from './db.js';
import { hashPassword } from './auth.js';
import * as E from './engine.js';

const USERS = [
  ['Admin', 'admin@chakula.app', null, 'admin', 'admin123'],
  ['Paul Kabeya', 'serveur@chakula.app', '0990000001', 'waiter', 'serveur123'],
  ['Marie M.', 'cuisine@chakula.app', null, 'kitchen', 'cuisine123'],
  ['Jean Dupont', 'jean@exemple.com', null, 'client', 'client123'],
];

const CATEGORIES = ['Entrées', 'Plats', 'Accompagnements', 'Boissons', 'Desserts'];

// [catégorie, nom, description, prix (centimes), promo, stock, minutes de préparation]
const ITEMS = [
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

// Articles utilisés par l'historique (les stocks faibles / ruptures restent intacts).
const POOL = ['Poulet braisé', 'Frites', 'Jus', 'Pizza Margherita', 'Bière', 'Brochettes de bœuf', 'Bananes plantain', 'Eau minérale', 'Pondu', 'Salade fraîcheur'];

const MIN = 60000;
const iso = (ms) => new Date(ms).toISOString();

/** Réécrit les horodatages d'une commande (et de ce qui en dépend). `t` = { created, paid, started, ready, served, cancelled } en ms. */
function backdate(orderId, t) {
  const keep = (col) => `${col} = CASE WHEN ${col} IS NULL THEN NULL ELSE ? END`;
  const v = (k) => (t[k] ? iso(t[k]) : null);
  run(
    `UPDATE orders SET created_at = ?, ${keep('paid_at')}, ${keep('started_at')}, ${keep('ready_at')}, ${keep('served_at')}, ${keep('cancelled_at')} WHERE id = ?`,
    v('created'), v('paid'), v('started'), v('ready'), v('served'), v('cancelled'), orderId,
  );
  run(
    `UPDATE order_events SET at = CASE type WHEN 'created' THEN ? WHEN 'paid' THEN ? WHEN 'started' THEN ? WHEN 'ready' THEN ? WHEN 'served' THEN ? ELSE ? END WHERE order_id = ?`,
    v('created'), v('paid'), v('started'), v('ready'), v('served'), v('cancelled') ?? v('paid'), orderId,
  );
  run(`UPDATE payments SET created_at = ? WHERE order_id = ?`, v('paid') ?? v('created'), orderId);
  run(`UPDATE invoices SET created_at = ? WHERE order_id = ?`, v('paid'), orderId);
  run(`UPDATE stock_movements SET created_at = CASE type WHEN 'cancel' THEN ? ELSE ? END WHERE order_id = ?`, v('cancelled'), v('paid'), orderId);
  run(`UPDATE notifications SET created_at = CASE type WHEN 'order_ready' THEN ? ELSE ? END WHERE order_id = ?`, v('ready'), v('paid'), orderId);
}

export function seed({ history = true } = {}) {
  if (one(`SELECT COUNT(*) AS n FROM users`).n) return;
  tx(() => {
    const created = E.now();
    for (const [name, email, phone, role, pw] of USERS)
      run(`INSERT INTO users (name, email, phone, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)`, name, email, phone, role, hashPassword(pw), created);
    for (let n = 1; n <= 20; n++) run(`INSERT INTO dining_tables (number, qr_token) VALUES (?, ?)`, n, E.randomToken(16));
    CATEGORIES.forEach((c, i) => run(`INSERT INTO categories (name, position) VALUES (?, ?)`, c, i));

    const user = (role) => one(`SELECT * FROM users WHERE role = ?`, role);
    const [adminU, waiter, cook, jean] = ['admin', 'waiter', 'kitchen', 'client'].map(user);

    ITEMS.forEach(([cat, name, description, price, promo, stock, prep], i) => {
      const catId = one(`SELECT id FROM categories WHERE name = ?`, cat).id;
      const id = run(
        `INSERT INTO items (category_id, name, description, price, promo_price, stock, alert_threshold, prep_minutes, position) VALUES (?, ?, ?, ?, ?, 0, 5, ?, ?)`,
        catId, name, description, price, promo, prep, i,
      ).lastInsertRowid;
      if (stock) E.moveStock(Number(id), stock, 'restock', { reason: 'Stock initial', actor: adminU });
    });
    run(`UPDATE stock_movements SET created_at = ?`, E.dayStart(new Date(), -8));
    if (!history) return;

    const itemId = (name) => one(`SELECT id FROM items WHERE name = ?`, name).id;
    let r = 7;
    const rnd = (n) => (r = (r * 1103515245 + 12345) % 2147483648) % n;
    const lines = () =>
      [...new Set(Array.from({ length: 1 + rnd(3) }, () => POOL[rnd(POOL.length)]))].map((n) => ({ itemId: itemId(n), quantity: 1 + rnd(3) }));

    const place = ({ items, table, assisted = false, customer = null }) => {
      if (assisted) return E.createAssistedOrder({ items, tableNumber: table, payment: { method: 'cash' } }, waiter);
      const id = E.createOrder({ items, tableNumber: table, customer });
      E.confirmPayment(E.startOnlinePayment(E.orderRow(id).code, rnd(4) ? 'mobile_money' : 'card'));
      return id;
    };

    // ── 7 derniers jours ──
    for (let d = 7; d >= 1; d--) {
      const day = Date.parse(E.dayStart(new Date(), -d));
      const count = 4 + rnd(4);
      for (let k = 0; k < count; k++) {
        const base = day + ((k % 2 ? 19 : 12) * 60 + rnd(150)) * MIN;
        const id = place({ items: lines(), table: 1 + rnd(20), assisted: k % 3 === 0, customer: k % 4 === 1 ? jean : null });
        const prep = 8 + rnd(18);
        const serveDelay = d === 3 && k === 0 ? 27 : 2 + rnd(10);
        if (d === 4 && k === 1) {
          E.cancelOrder(id, 'Client parti avant la préparation', adminU);
          backdate(id, { created: base, paid: base + MIN, cancelled: base + 6 * MIN });
        } else {
          E.startOrder(id, cook);
          E.readyOrder(id, cook);
          E.serveOrder(id, waiter);
          backdate(id, { created: base, paid: base + MIN, started: base + 3 * MIN, ready: base + (3 + prep) * MIN, served: base + (3 + prep + serveDelay) * MIN });
        }
        run(`DELETE FROM notifications WHERE order_id = ?`, id);
      }
    }
    const move = (name, delta, type, reason, daysAgo) => {
      E.moveStock(itemId(name), delta, type, { reason, actor: adminU });
      run(`UPDATE stock_movements SET created_at = ? WHERE id = (SELECT MAX(id) FROM stock_movements)`, iso(Date.parse(E.dayStart(new Date(), -daysAgo)) + 10 * 60 * MIN));
    };
    move('Poulet braisé', 20, 'restock', 'Livraison du fournisseur', 4);
    move('Bière', -2, 'loss', 'Bouteilles cassées', 2);

    // ── Aujourd'hui : servie, reçue, en préparation, prête ──
    const now = Date.now();
    const today = Date.parse(E.dayStart());
    const at = (minAgo) => Math.max(today, now - minAgo * MIN);

    const lunch = place({ items: [{ itemId: itemId('Pondu'), quantity: 1 }, { itemId: itemId('Bière'), quantity: 1 }], table: 3, customer: jean });
    E.startOrder(lunch, cook);
    E.readyOrder(lunch, cook);
    E.serveOrder(lunch, waiter);
    backdate(lunch, { created: at(180), paid: at(179), started: at(176), ready: at(160), served: at(155) });

    const ready = place({
      items: [{ itemId: itemId('Poulet braisé'), quantity: 2 }, { itemId: itemId('Frites'), quantity: 1 }, { itemId: itemId('Jus'), quantity: 2 }],
      table: 10,
      customer: jean,
    });
    E.startOrder(ready, cook);
    E.readyOrder(ready, cook);
    backdate(ready, { created: at(32), paid: at(31), started: at(28), ready: at(6) });

    const preparing = place({ items: [{ itemId: itemId('Pizza Margherita'), quantity: 1 }, { itemId: itemId('Bière'), quantity: 2 }], table: 4, assisted: true });
    E.startOrder(preparing, cook);
    backdate(preparing, { created: at(14), paid: at(14), started: at(9) });

    const received = place({ items: [{ itemId: itemId('Brochettes de bœuf'), quantity: 2 }, { itemId: itemId('Bananes plantain'), quantity: 1 }], table: 15 });
    backdate(received, { created: at(3), paid: at(2) });

    run(`DELETE FROM notifications WHERE order_id = ?`, lunch);
  });
  console.log(`Base initialisée : ${all(`SELECT id FROM orders`).length} commandes de démo.`);
}
