import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, one } from '../src/db.js';
import { seed } from '../src/seed.js';
import * as E from '../src/engine.js';

openDb(':memory:');
seed({ history: false });

const user = (role) => one(`SELECT * FROM users WHERE role = ?`, role);
const waiter = user('waiter');
const cook = user('kitchen');
const item = (name) => one(`SELECT * FROM items WHERE name = ?`, name);
const stock = (name) => item(name).stock;
const cart = () => [
  { itemId: item('Poulet braisé').id, quantity: 2 },
  { itemId: item('Frites').id, quantity: 1 },
  { itemId: item('Jus').id, quantity: 2 },
];
const qr = (o) => `chakulaflow://order/${o.code}?r=${E.getSettings().restaurantId}`;

test('client : création -> paiement -> stock -> prête -> servie, second service refusé', () => {
  const before = stock('Poulet braisé');
  const id = E.createOrder({ items: cart(), tableNumber: 10 });
  let o = E.orderView(id);
  assert.equal(o.status, 'pending_payment');
  assert.equal(o.number, 1001);
  assert.equal(o.code.length, 24);
  assert.deepEqual([o.subtotal, o.vat, o.total], [2800, 504, 3304]);
  assert.equal(stock('Poulet braisé'), before, 'pas de décrément avant paiement');
  assert.equal(E.scanOrder(qr(o)).result, 'unpaid');

  E.confirmPayment(E.startOnlinePayment(o.code, 'mobile_money'));
  o = E.orderView(id);
  assert.equal(o.status, 'received');
  assert.equal(o.payment.status, 'success');
  assert.ok(o.paidAt);
  assert.equal(stock('Poulet braisé'), before - 2);
  assert.ok(one(`SELECT 1 FROM stock_movements WHERE order_id = ? AND type = 'order'`, id));
  assert.equal(one(`SELECT number FROM invoices WHERE order_id = ?`, id).number, `FAC-${new Date().getFullYear()}-1001`);
  assert.equal(E.scanOrder(qr(o)).result, 'not_ready');
  assert.throws(() => E.serveOrder(id, waiter), { status: 409 });

  E.startOrder(id, cook);
  E.readyOrder(id, cook);
  assert.equal(E.scanOrder(qr(o)).result, 'ok');
  assert.equal(E.scanOrder(`chakulaflow://order/${o.code}?r=autre`).result, 'other_restaurant');
  assert.equal(E.scanOrder('n importe quoi').result, 'invalid');

  E.serveOrder(id, waiter);
  assert.equal(E.orderView(id).status, 'served');
  assert.throws(() => E.serveOrder(id, waiter), { status: 409, message: 'Cette commande a déjà été servie.' });
  assert.equal(E.scanOrder(qr(o)).result, 'served');
  assert.deepEqual(
    E.orderView(id).events.map((e) => e.type),
    ['created', 'paid', 'started', 'ready', 'served'],
  );
});

test('stock insuffisant -> 409 avec message clair', () => {
  const it = item('Gâteau au chocolat');
  assert.throws(() => E.createOrder({ items: [{ itemId: it.id, quantity: it.stock + 1 }], tableNumber: 1 }), {
    status: 409,
    message: `Plus assez de Gâteau au chocolat en stock (reste ${it.stock}).`,
  });
  assert.throws(() => E.createOrder({ items: cart(), tableNumber: 999 }), { status: 400, message: 'Table inconnue.' });
});

test('commande assistée en espèces avec monnaie', () => {
  const before = stock('Jus');
  assert.throws(
    () => E.createAssistedOrder({ items: cart(), tableNumber: 4, payment: { method: 'cash', amountReceived: 3000 } }, waiter),
    { status: 400, message: 'Montant reçu insuffisant.' },
  );
  assert.equal(stock('Jus'), before, 'transaction annulée');

  const id = E.createAssistedOrder({ items: cart(), tableNumber: 4, payment: { method: 'cash', amountReceived: 4000 } }, waiter);
  const o = E.orderView(id);
  assert.equal(o.source, 'assisted');
  assert.equal(o.status, 'received');
  assert.equal(o.waiterId, waiter.id);
  assert.equal(o.payment.provider, 'cash');
  assert.equal(one(`SELECT change_due FROM payments WHERE order_id = ?`, id).change_due, 696);
  assert.equal(stock('Jus'), before - 2);
  assert.ok(one(`SELECT 1 FROM notifications WHERE order_id = ? AND type = 'new_assisted'`, id));
});

test('annulation remet le stock et rembourse', () => {
  const before = stock('Frites');
  const id = E.createAssistedOrder({ items: cart(), tableNumber: 5, payment: { method: 'cash' } }, waiter);
  assert.equal(stock('Frites'), before - 1);
  E.cancelOrder(id, 'Client parti', waiter);
  const o = E.orderView(id);
  assert.equal(o.status, 'cancelled');
  assert.equal(o.payment.status, 'refunded');
  assert.equal(stock('Frites'), before);
  assert.ok(one(`SELECT 1 FROM stock_movements WHERE order_id = ? AND type = 'cancel'`, id));
  assert.equal(o.events.at(-1).label, 'Commande annulée : Client parti');
  assert.throws(() => E.cancelOrder(id, 'encore', waiter), { status: 409 });
});

test('changement de table : événement + notification serveur', () => {
  const id = E.createAssistedOrder({ items: cart(), tableNumber: 10, payment: { method: 'cash' } }, waiter);
  E.changeTable(id, 15, waiter);
  const o = E.orderView(id);
  assert.equal(o.tableNumber, 15);
  assert.equal(o.events.at(-1).label, 'Table 10 → Table 15');
  const n = E.listNotifications('waiter').find((x) => x.orderId === id);
  assert.equal(n.message, `Commande #${o.number} déplacée — Table 10 → Table 15`);
  assert.ok(!E.listNotifications('kitchen').some((x) => x.type === 'order_ready'));
});
