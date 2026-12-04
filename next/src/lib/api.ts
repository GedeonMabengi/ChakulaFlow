import { randomBytes } from 'node:crypto';
import type { PoolClient, QueryResultRow } from '@neondatabase/serverless';
import { authenticate, checkPassword, createSession, hashPassword, normEmail, normPhone, publicUser, requireRole, type AuthUser, type Role } from './auth';
import { one, query, transaction } from './db';
import { cleanOrigin, corsHeaders, fail, HttpError, json, noContent, text, toId } from './http';
import { handleAdminApi } from './admin-api';
import { getSettings } from './settings';
import { invoiceDoc as getInvoiceDoc, orderView } from './views';

type Row = QueryResultRow;
type OrderStatus = 'pending_payment' | 'received' | 'preparing' | 'ready' | 'served' | 'cancelled';
type PaymentMethod = 'mobile_money' | 'card' | 'cash' | 'other';
type PaymentStatus = 'pending' | 'success' | 'failed' | 'cancelled' | 'refunded';
const ORDER_STATUSES: OrderStatus[] = ['pending_payment', 'received', 'preparing', 'ready', 'served', 'cancelled'];

const oneIn = async <T extends QueryResultRow>(client: PoolClient, sql: string, values: unknown[] = []) =>
  (await client.query<T>(sql, values)).rows[0] ?? null;
const allIn = async <T extends QueryResultRow>(client: PoolClient, sql: string, values: unknown[] = []) =>
  (await client.query<T>(sql, values)).rows;

const now = () => new Date().toISOString();
const randomCode = (length: number) => randomBytes(length).toString('base64url').slice(0, length);
const paymentReference = () => `TX${randomBytes(8).toString('hex').toUpperCase()}`;
const publicUrl = () => process.env.PUBLIC_URL
  || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
const parseBool = (value: string | null) => value === 'true' ? true : value === 'false' ? false : undefined;
const roleView = (user: AuthUser | null) => user?.role === 'waiter' ? 'waiter' : null;

function itemView(item: Row, favorite?: boolean) {
  return {
    id: Number(item.id), categoryId: Number(item.category_id), name: item.name, description: item.description,
    price: item.price, promoPrice: item.promo_price, imageUrl: item.image_url, available: item.available,
    stock: item.stock, alertThreshold: item.alert_threshold, prepMinutes: item.prep_minutes, position: item.position,
    ...(favorite === undefined ? {} : { favorite }),
  };
}

async function kitchenView(orderId: number) {
  const order = await one<Row>(`SELECT * FROM orders WHERE id = $1`, [orderId]);
  if (!order) fail(404, 'Commande introuvable.');
  const items = await query<Row>(`SELECT id, name, quantity, issue FROM order_items WHERE order_id = $1 ORDER BY id`, [orderId]);
  return {
    id: Number(order.id), number: Number(order.number), status: order.status, tableNumber: order.table_number,
    source: order.source, note: order.note, items: items.map((item) => ({
      id: Number(item.id), name: item.name, quantity: item.quantity, issue: item.issue,
    })),
    paidAt: new Date(order.paid_at).toISOString(),
    startedAt: order.started_at ? new Date(order.started_at).toISOString() : null,
    readyAt: order.ready_at ? new Date(order.ready_at).toISOString() : null,
  };
}

async function addEvent(client: PoolClient, orderId: number, type: string, label: string, user?: AuthUser | null) {
  await client.query(
    `INSERT INTO order_events (order_id, type, label, user_name) VALUES ($1, $2, $3, $4)`,
    [orderId, type, label, user?.name ?? null],
  );
}

async function notify(client: PoolClient, type: string, message: string, orderId: number | null, audience: Role[]) {
  const settings = await getSettings();
  const enabled = audience.filter((role) => role === 'admin' || settings.notifications[role as 'waiter' | 'kitchen' | 'client'] !== false);
  await client.query(
    `INSERT INTO notifications (type, message, order_id, audience) VALUES ($1, $2, $3, $4)`,
    [type, message, orderId, enabled.length ? enabled : ['admin']],
  );
}

async function moveStock(
  client: PoolClient,
  itemId: number,
  delta: number,
  type: string,
  actor?: AuthUser | null,
  orderId: number | null = null,
  reason: string | null = null,
) {
  await client.query(`UPDATE items SET stock = stock + $1 WHERE id = $2`, [delta, itemId]);
  await client.query(
    `INSERT INTO stock_movements (item_id, delta, type, reason, user_name, order_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [itemId, delta, type, reason, actor?.name ?? null, orderId],
  );
}

async function pricedLines(client: PoolClient, lines: unknown) {
  if (!Array.isArray(lines) || lines.length === 0) fail(400, 'Ajoutez au moins un article.');
  if (lines.length > 50) fail(400, 'Trop de lignes dans la commande.');
  const quantities = new Map<number, number>();
  for (const raw of lines) {
    const line = raw as { itemId?: unknown; quantity?: unknown };
    if (!Number.isInteger(line.itemId) || Number(line.itemId) < 1) fail(400, 'Article invalide.');
    if (!Number.isInteger(line.quantity) || Number(line.quantity) < 1 || Number(line.quantity) > 99) {
      fail(400, 'Quantité invalide (entre 1 et 99).');
    }
    const itemId = Number(line.itemId);
    quantities.set(itemId, (quantities.get(itemId) ?? 0) + Number(line.quantity));
  }
  const result = [];
  for (const [itemId, quantity] of [...quantities].sort(([a], [b]) => a - b)) {
    const result = await client.query<Row>(`SELECT * FROM items WHERE id = $1 AND deleted = FALSE FOR UPDATE`, [itemId]);
    const item = result.rows[0];
    if (!item) fail(409, "Un article de la commande n'existe plus.");
    if (!item.available) fail(409, `${item.name} n'est pas disponible pour le moment.`);
    if (item.stock < quantity) {
      fail(409, item.stock > 0 ? `Plus assez de ${item.name} en stock (reste ${item.stock}).` : `${item.name} est en rupture de stock.`);
    }
    const unitPrice = item.promo_price ?? item.price;
    result.push({ item, quantity, unitPrice, total: unitPrice * quantity });
  }
  return result;
}

const totals = (subtotal: number, rate: number) => {
  const vat = Math.round(subtotal * rate);
  return { subtotal, vat, discount: 0, total: subtotal + vat };
};

async function assertActiveTable(client: PoolClient, tableNumber: unknown) {
  if (!Number.isInteger(tableNumber) || Number(tableNumber) < 1) fail(400, 'Numéro de table invalide.');
  const table = await client.query(`SELECT id FROM dining_tables WHERE number = $1 AND active = TRUE`, [tableNumber]);
  if (!table.rowCount) fail(400, 'Table inconnue.');
}

async function createOrder(
  client: PoolClient,
  input: { items: unknown; tableNumber: unknown; note?: unknown; customer?: AuthUser | null; source?: string; actor?: AuthUser | null },
) {
  await assertActiveTable(client, input.tableNumber);
  const lines = await pricedLines(client, input.items);
  const settings = await getSettings();
  const amount = totals(lines.reduce((sum, line) => sum + line.total, 0), settings.vatRate);
  const inserted = await client.query<Row>(
    `INSERT INTO orders (code, source, status, table_number, customer_id, customer_name, customer_phone, waiter_id, note,
                         subtotal, vat_rate, vat, discount, total)
     VALUES ($1,$2,'pending_payment',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     RETURNING id, number`,
    [
      randomCode(24), input.source ?? 'client', input.tableNumber, input.customer?.role === 'client' ? input.customer.id : null,
      input.customer?.role === 'client' ? input.customer.name : null,
      input.customer?.role === 'client' ? input.customer.phone : null,
      input.actor?.id ?? null, text(input.note, 300), amount.subtotal, settings.vatRate, amount.vat, amount.discount, amount.total,
    ],
  );
  const orderId = Number(inserted.rows[0].id);
  for (const line of lines) {
    await client.query(
      `INSERT INTO order_items (order_id, item_id, name, unit_price, quantity, total) VALUES ($1,$2,$3,$4,$5,$6)`,
      [orderId, line.item.id, line.item.name, line.unitPrice, line.quantity, line.total],
    );
  }
  await addEvent(client, orderId, 'created', 'Commande créée', input.actor ?? input.customer);
  return { id: orderId, number: Number(inserted.rows[0].number) };
}

async function addPayment(client: PoolClient, orderId: number, input: {
  method: PaymentMethod; provider: string; status: PaymentStatus; amount: number; received?: number | null; change?: number | null;
}) {
  const result = await client.query<Row>(
    `INSERT INTO payments (order_id, method, provider, status, amount, reference, amount_received, change_due)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [orderId, input.method, input.provider, input.status, input.amount, paymentReference(), input.received ?? null, input.change ?? null],
  );
  return Number(result.rows[0].id);
}

async function confirmPayment(client: PoolClient, paymentId: number, actor: AuthUser | null = null, notification = 'new_order') {
  const payment = await oneIn<Row>(client, `SELECT * FROM payments WHERE id = $1 FOR UPDATE`, [paymentId]);
  if (!payment) fail(404, 'Paiement introuvable.');
  if (payment.status === 'success') return Number(payment.order_id);
  const order = await oneIn<Row>(client, `SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [payment.order_id]);
  if (!order) fail(404, 'Commande introuvable.');
  await client.query(`UPDATE payments SET status = 'success' WHERE id = $1`, [paymentId]);
  if (order.status !== 'pending_payment') {
    await notify(client, 'item_issue', `Commande #${order.number} : paiement reçu alors que la commande n'attendait plus de paiement.`, Number(order.id), ['admin']);
    return Number(order.id);
  }
  await client.query(`UPDATE orders SET status = 'received', paid_at = NOW() WHERE id = $1`, [order.id]);
  const itemRows = await allIn<Row>(client, `SELECT id, item_id, quantity, name FROM order_items WHERE order_id = $1`, [order.id]);
  for (const item of itemRows) {
    await moveStock(client, Number(item.item_id), -Number(item.quantity), 'order', actor, Number(order.id));
    const remaining = await oneIn<{ stock: number } & QueryResultRow>(client, `SELECT stock FROM items WHERE id = $1`, [item.item_id]);
    if ((remaining?.stock ?? 0) < 0) {
      await notify(client, 'item_issue', `Commande #${order.number} : stock insuffisant pour ${item.name}, à vérifier.`, Number(order.id), ['admin']);
    }
  }
  const invoiceNumber = `FAC-${new Date().getFullYear()}-${order.number}`;
  await client.query(
    `INSERT INTO invoices (number, order_id, total) VALUES ($1,$2,$3) ON CONFLICT (order_id) DO NOTHING`,
    [invoiceNumber, order.id, order.total],
  );
  await addEvent(client, Number(order.id), 'paid', 'Paiement confirmé', actor);
  const type = notification === 'new_assisted' ? notification : 'new_order';
  await notify(
    client, type, `${notification === 'new_assisted' ? 'Nouvelle commande assistée' : 'Nouvelle commande'} #${order.number} — Table ${order.table_number}`,
    Number(order.id), ['kitchen', 'admin'],
  );
  return Number(order.id);
}

function validatePaymentMethod(value: unknown): PaymentMethod {
  if (value !== 'mobile_money' && value !== 'card' && value !== 'cash' && value !== 'other') fail(400, 'Moyen de paiement invalide.');
  return value;
}

async function eventOrder(client: PoolClient, orderId: number, expected: OrderStatus[], status: OrderStatus, type: string, label: string, user: AuthUser) {
  const order = await oneIn<Row>(client, `SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
  if (!order) fail(404, 'Commande introuvable.');
  if (!expected.includes(order.status)) fail(409, 'Cette commande ne peut pas effectuer cette action.');
  const timestamp = now();
  const columns: Record<string, string> = {
    preparing: 'started_at',
    ready: 'ready_at',
    served: 'served_at',
    cancelled: 'cancelled_at',
  };
  const timeColumn = columns[status];
  await client.query(
    `UPDATE orders SET status = $1${timeColumn ? `, ${timeColumn} = $2` : ''} WHERE id = $${timeColumn ? 3 : 2}`,
    timeColumn ? [status, timestamp, orderId] : [status, orderId],
  );
  await addEvent(client, orderId, type, label, user);
  return Number(orderId);
}

async function parseBody(request: Request) {
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, 'Corps de requête JSON invalide.');
    return value as Row;
  } catch {
    return fail(400, 'Corps de requête JSON invalide.');
  }
}

async function orderByCode(code: string) {
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(code)) fail(404, 'Commande introuvable.');
  return one<Row>(`SELECT * FROM orders WHERE code = $1`, [code]) ?? fail(404, 'Commande introuvable.');
}

async function tableState(number: number) {
  const rows = await query<Row>(
    `SELECT status FROM orders
     WHERE table_number = $1 AND (
       status IN ('received','preparing','ready')
       OR (status = 'pending_payment' AND created_at > NOW() - INTERVAL '45 minutes')
       OR (status = 'served' AND served_at > NOW() - INTERVAL '45 minutes')
     )`,
    [number],
  );
  if (rows.some((row) => row.status === 'ready')) return 'ready';
  if (rows.some((row) => row.status === 'received' || row.status === 'preparing')) return 'ordering';
  return rows.length ? 'occupied' : 'free';
}

async function tableView(row: Row) {
  return {
    id: Number(row.id), number: row.number, qrToken: row.qr_token, active: row.active,
    state: await tableState(row.number),
  };
}

function matchesQr(payload: string) {
  const match = /^chakulaflow:\/\/(table|order)\/([A-Za-z0-9_-]+)(?:\?r=([^&]+))?$/.exec(payload.trim());
  if (!match) return null;
  let restaurantId: string | null = null;
  try {
    restaurantId = match[3] ? decodeURIComponent(match[3]) : null;
  } catch {
    return null;
  }
  return { kind: match[1], code: match[2], restaurantId };
}

async function handle(request: Request): Promise<Response> {
  const origin = cleanOrigin(request);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  let parts: string[];
  try {
    parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    fail(400, 'Chemin de requête invalide.');
  }
  if (parts[0] === 'uploads' && parts.length === 2 && method === 'GET') {
    const image = await one<Row>(`SELECT mime,data FROM uploads WHERE id=$1`, [toId(parts[1])]);
    if (!image) fail(404, 'Image introuvable.');
    const headers = corsHeaders(origin);
    headers.set('Content-Type', image.mime);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    return new Response(new Uint8Array(image.data), { status: 200, headers });
  }
  const user = await authenticate(request);

  if (path === '/health' && method === 'GET') return json({ status: 'ok' }, 200, origin);
  if (path === '/payments/cinetpay/notify' && method === 'POST') {
    let reference: FormDataEntryValue | null;
    try {
      reference = (await request.formData()).get('cpm_trans_id');
    } catch {
      fail(400, 'Notification de paiement invalide.');
    }
    if (typeof reference === 'string') {
      const payment = await one<{ id: number }>(`SELECT id FROM payments WHERE reference=$1`, [reference]);
      if (payment) await verifyCinetPay(Number(payment.id));
    }
    return new Response(null, { status: 200, headers: corsHeaders(origin) });
  }
  if (path === '/payments/cinetpay/notify' && method === 'GET') {
    return new Response(null, { status: 200, headers: corsHeaders(origin) });
  }
  if (path === '/payments/cinetpay/return' && ['GET', 'POST'].includes(method)) {
    return new Response(
      '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paiement</title><body style="font-family:system-ui;background:#f7f2ea;color:#1c1917;display:grid;place-items:center;min-height:100vh"><main><h1>Merci !</h1><p>Revenez à l’application pour suivre votre commande.</p></main></body></html>',
      { status: 200, headers: { ...Object.fromEntries(corsHeaders(origin)), 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }

  if (path === '/auth/login' && method === 'POST') {
    const body = await parseBody(request);
    const identifier = text(body.identifier, 120, 'Indiquez votre email ou téléphone.')!;
    const password = typeof body.password === 'string' ? body.password : '';
    const normalizedEmail = normEmail(identifier);
    const normalizedPhone = normPhone(identifier);
    const account = normalizedEmail?.includes('@')
      ? await one<AuthUser & { password_hash: string }>(`SELECT * FROM users WHERE email = $1`, [normalizedEmail])
      : await one<AuthUser & { password_hash: string }>(`SELECT * FROM users WHERE phone = $1`, [normalizedPhone]);
    if (!account || !checkPassword(password, account.password_hash)) fail(401, 'Identifiant ou mot de passe incorrect.');
    if (!account.active) fail(403, 'Ce compte est désactivé.');
    return json({ token: await createSession(Number(account.id)), user: publicUser(account) }, 200, origin);
  }

  if (path === '/auth/register' && method === 'POST') {
    const body = await parseBody(request);
    const name = text(body.name, 80, 'Indiquez votre nom.');
    const email = normEmail(text(body.email, 120));
    const phone = normPhone(text(body.phone, 30));
    if (!email && !phone) fail(400, 'Indiquez un email ou un numéro de téléphone.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Email invalide.');
    if (phone && !/^\+?\d{6,15}$/.test(phone)) fail(400, 'Numéro de téléphone invalide.');
    if (typeof body.password !== 'string' || body.password.length < 6 || body.password.length > 200) {
      fail(400, 'Le mot de passe doit contenir au moins 6 caractères.');
    }
    const inserted = await query<AuthUser>(
      `INSERT INTO users (name, email, phone, role, password_hash) VALUES ($1,$2,$3,'client',$4) RETURNING *`,
      [name, email, phone, hashPassword(body.password)],
    );
    return json({ token: await createSession(Number(inserted[0].id)), user: publicUser(inserted[0]) }, 201, origin);
  }

  if (path === '/auth/logout' && method === 'POST') {
    const token = /^Bearer\s+([a-f0-9]{64})$/i.exec(request.headers.get('authorization') ?? '')?.[1];
    if (token) await query(`DELETE FROM sessions WHERE token = $1`, [token]);
    return noContent(origin);
  }
  if (path === '/auth/me' && method === 'GET') return json(publicUser(requireRole(user)), 200, origin);
  if (path === '/auth/forgot' && method === 'POST') {
    await parseBody(request);
    return json({ ok: true }, 200, origin);
  }

  if (path === '/settings/public' && method === 'GET') {
    const settings = await getSettings();
    return json({
      restaurantId: settings.restaurantId, restaurantName: settings.restaurantName, logoUrl: settings.logoUrl,
      currency: settings.currency, currencyCode: settings.currencyCode, vatRate: settings.vatRate,
      paymentMethods: settings.paymentMethods, demoPayments: settings.demoPayments,
    }, 200, origin);
  }
  if (path === '/categories' && method === 'GET') {
    return json(await query(`SELECT id, name, position FROM categories ORDER BY position, id`), 200, origin);
  }
  if (path === '/menu' && method === 'GET') {
    const favorites = user ? new Set((await query<{ item_id: number }>(`SELECT item_id FROM favorites WHERE user_id = $1`, [user.id])).map((x) => Number(x.item_id))) : null;
    const [categories, items] = await Promise.all([
      query(`SELECT id, name, position FROM categories ORDER BY position, id`),
      query<Row>(
        `SELECT i.* FROM items i JOIN categories c ON c.id = i.category_id
         WHERE i.deleted = FALSE ORDER BY c.position, i.position, i.id`,
      ),
    ]);
    return json({ categories, items: items.map((item) => itemView(item, favorites?.has(Number(item.id)))) }, 200, origin);
  }
  if (parts[0] === 'menu' && parts[2] === 'favorite' && method === 'POST') {
    const client = requireRole(user, 'client');
    const itemId = toId(parts[1]);
    if (!await one(`SELECT id FROM items WHERE id = $1 AND deleted = FALSE`, [itemId])) fail(404, 'Article introuvable.');
    const favorite = await one(`SELECT 1 FROM favorites WHERE user_id = $1 AND item_id = $2`, [client.id, itemId]);
    if (favorite) {
      await query(`DELETE FROM favorites WHERE user_id = $1 AND item_id = $2`, [client.id, itemId]);
      return json({ favorite: false }, 200, origin);
    }
    await query(`INSERT INTO favorites (user_id, item_id) VALUES ($1,$2)`, [client.id, itemId]);
    return json({ favorite: true }, 200, origin);
  }
  if (path === '/tables' && method === 'GET') {
    const rows = await query<Row>(`SELECT * FROM dining_tables WHERE active = TRUE ORDER BY number`);
    return json(await Promise.all(rows.map(tableView)), 200, origin);
  }
  if (parts[0] === 'tables' && parts[1] === 'qr' && parts.length === 3 && method === 'GET') {
    const table = await one<Row>(`SELECT * FROM dining_tables WHERE qr_token = $1 AND active = TRUE`, [parts[2]]);
    if (!table) fail(404, 'Table inconnue.');
    return json(await tableView(table), 200, origin);
  }

  if (path === '/orders' && method === 'POST') {
    const body = await parseBody(request);
    const client = user?.role === 'client' ? user : null;
    const created = await transaction((tx) => createOrder(tx, {
      items: body.items, tableNumber: body.tableNumber, note: body.note, customer: client,
    }));
    return json(await orderView(created.id), 201, origin);
  }
  if (parts[0] === 'orders' && parts[1] === 'by-code' && parts[2]) {
    const order = await orderByCode(parts[2]);
    if (parts.length === 3 && method === 'GET') {
      if (order.status === 'pending_payment') {
        const pending = await one<Row>(
          `SELECT id FROM payments WHERE order_id = $1 AND provider = 'cinetpay' AND status = 'pending' ORDER BY id DESC LIMIT 1`,
          [order.id],
        );
        if (pending && process.env.CINETPAY_APIKEY && process.env.CINETPAY_SITE_ID) {
          await verifyCinetPay(Number(pending.id));
        }
      }
      return json(await orderView(Number(order.id), roleView(user)), 200, origin);
    }
    if (parts.length === 4 && parts[3] === 'pay' && method === 'POST') {
      const body = await parseBody(request);
      const paymentMethod = validatePaymentMethod(body.method);
      if (paymentMethod !== 'mobile_money' && paymentMethod !== 'card') fail(400, 'Moyen de paiement invalide.');
      const settings = await getSettings();
      if (!settings.paymentMethods[paymentMethod]) fail(400, "Ce moyen de paiement n'est pas proposé.");
      const paymentId = await transaction(async (tx) => {
        const locked = await oneIn<Row>(tx, `SELECT * FROM orders WHERE code = $1 FOR UPDATE`, [order.code]);
        if (!locked) fail(404, 'Commande introuvable.');
        if (locked.status !== 'pending_payment') fail(409, 'Cette commande est déjà payée.');
        await tx.query(`UPDATE payments SET status = 'cancelled' WHERE order_id = $1 AND status = 'pending'`, [locked.id]);
        return addPayment(tx, Number(locked.id), { method: paymentMethod, provider: 'cinetpay', status: 'pending', amount: locked.total });
      });
      const checkoutUrl = settings.cinetpayConfigured ? await initCinetPay(paymentId, paymentMethod) : null;
      return json({ paymentId, checkoutUrl }, 201, origin);
    }
    if (parts.length === 4 && parts[3] === 'table' && method === 'POST') {
      const body = await parseBody(request);
      await changeTable(Number(order.id), Number(body.tableNumber), user);
      return json(await orderView(Number(order.id), roleView(user)), 200, origin);
    }
    if (parts.length === 4 && parts[3] === 'invoice' && method === 'GET') {
      const invoice = await one<Row>(`SELECT * FROM invoices WHERE order_id = $1`, [order.id]);
      if (!invoice) fail(404, 'La facture est disponible après le paiement.');
      return json(await getInvoiceDoc(invoice, Number(order.id)), 200, origin);
    }
  }
  if (path === '/me/orders' && method === 'GET') {
    const client = requireRole(user);
    const orders = await query<Row>(`SELECT id FROM orders WHERE customer_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100`, [client.id]);
    return json(await Promise.all(orders.map((order) => orderView(Number(order.id)))), 200, origin);
  }

  if (parts[0] === 'payments' && parts[1] && (parts[2] === 'simulate' || parts[2] === 'cancel') && method === 'POST') {
    const paymentId = toId(parts[1]);
    const payment = await one<Row>(`SELECT * FROM payments WHERE id = $1`, [paymentId]);
    if (!payment) fail(404, 'Paiement introuvable.');
    if (payment.provider !== 'cinetpay') fail(409, "Ce paiement n'est pas un paiement en ligne.");
    const settings = await getSettings();
    if (parts[2] === 'simulate' && settings.cinetpayConfigured) fail(403, 'Simulation désactivée : CinetPay est configuré.');
    if (parts[2] === 'cancel') {
      await settlePayment(paymentId, 'cancelled');
    } else {
      const body = await parseBody(request);
      if (body.outcome !== 'success' && body.outcome !== 'failed') fail(400, 'Résultat de simulation invalide.');
      await settlePayment(paymentId, body.outcome);
    }
    return json(await orderView(Number(payment.order_id), roleView(user)), 200, origin);
  }

  if (path === '/orders/assisted' && method === 'POST') {
    const staff = requireRole(user, 'waiter', 'admin');
    const body = await parseBody(request);
    const paymentMethod = validatePaymentMethod(body.payment?.method);
    if (paymentMethod !== 'cash' && paymentMethod !== 'other') fail(400, 'Moyen de paiement invalide.');
    const created = await transaction(async (tx) => {
      const order = await createOrder(tx, {
        items: body.items, tableNumber: body.tableNumber, note: body.note, actor: staff, source: 'assisted',
      });
      await tx.query(
        `UPDATE orders SET customer_name = $1, customer_phone = $2 WHERE id = $3`,
        [text(body.customerName, 80), normPhone(text(body.customerPhone, 30)), order.id],
      );
      const settings = await getSettings();
      if (!settings.paymentMethods[paymentMethod]) fail(400, "Ce moyen de paiement n'est pas proposé.");
      const current = await oneIn<Row>(tx, `SELECT total FROM orders WHERE id = $1`, [order.id]);
      const received = body.payment.amountReceived ?? null;
      if (received !== null && (!Number.isInteger(received) || received < current!.total)) fail(400, 'Montant reçu insuffisant.');
      const id = await addPayment(tx, order.id, {
        method: paymentMethod, provider: paymentMethod === 'cash' ? 'cash' : 'manual', status: 'pending',
        amount: current!.total, received, change: received === null ? null : received - current!.total,
      });
      await confirmPayment(tx, id, staff, 'new_assisted');
      return order.id;
    });
    return json(await orderView(created, roleView(user)), 201, origin);
  }

  if (path === '/orders/scan' && method === 'POST') {
    const staff = requireRole(user, 'waiter', 'admin');
    const body = await parseBody(request);
    if (typeof body.payload !== 'string' || body.payload.length > 500) fail(400, 'Contenu du QR invalide.');
    const qr = matchesQr(body.payload);
    if (!qr || qr.kind !== 'order') return json({ result: 'invalid', order: null }, 200, origin);
    const settings = await getSettings();
    if (qr.restaurantId && qr.restaurantId !== settings.restaurantId) {
      return json({ result: 'other_restaurant', order: null }, 200, origin);
    }
    const scanned = await one<Row>(`SELECT * FROM orders WHERE code = $1`, [qr.code]);
    if (!scanned) return json({ result: 'invalid', order: null }, 200, origin);
    const result: Record<OrderStatus, string> = {
      pending_payment: 'unpaid', received: 'not_ready', preparing: 'not_ready', ready: 'ok', served: 'served', cancelled: 'cancelled',
    };
    return json({ result: result[scanned.status as OrderStatus], order: await orderView(Number(scanned.id), roleView(staff)) }, 200, origin);
  }

  if (parts[0] === 'orders' && parts.length === 2 && method === 'GET' && /^\d+$/.test(parts[1])) {
    requireRole(user, 'waiter', 'admin');
    return json(await orderView(toId(parts[1]), roleView(user)), 200, origin);
  }
  if (parts[0] === 'orders' && parts[1] && /^\d+$/.test(parts[1])) {
    const staff = requireRole(user, 'waiter', 'admin');
    const orderId = toId(parts[1]);
    if (parts.length === 3 && parts[2] === 'serve' && method === 'POST') {
      await transaction(async (tx) => {
        const id = await eventOrder(tx, orderId, ['ready'], 'served', 'served', 'Commande servie', staff);
        await tx.query(`UPDATE orders SET waiter_id = COALESCE(waiter_id, $1) WHERE id = $2`, [staff.id, id]);
      });
      return json(await orderView(orderId, roleView(staff)), 200, origin);
    }
    if (parts.length === 3 && parts[2] === 'cancel' && method === 'POST') {
      const body = await parseBody(request);
      const reason = text(body.reason, 200, "Indiquez la raison de l'annulation.")!;
      if (staff.role === 'waiter' && !(await getSettings()).rules.waiterCanCancel) {
        fail(403, "Vous n'êtes pas autorisé à annuler une commande. Demandez à un administrateur.");
      }
      await cancelOrder(orderId, reason, staff);
      return json(await orderView(orderId, roleView(staff)), 200, origin);
    }
    if (parts.length === 3 && parts[2] === 'table' && method === 'POST') {
      const body = await parseBody(request);
      await changeTable(orderId, Number(body.tableNumber), staff);
      return json(await orderView(orderId, roleView(staff)), 200, origin);
    }
    if (parts.length === 3 && parts[2] === 'items' && method === 'POST') {
      const body = await parseBody(request);
      await addOrderItems(orderId, body, staff);
      return json(await orderView(orderId, roleView(staff)), 200, origin);
    }
  }
  if (parts[0] === 'orders' && parts.length === 1 && method === 'GET') {
    return json(await listOrders(url, requireRole(user, 'waiter', 'admin')), 200, origin);
  }

  if (path === '/notifications' && method === 'GET') {
    const staff = requireRole(user, 'waiter', 'kitchen', 'admin');
    const since = url.searchParams.get('since');
    if (since && Number.isNaN(Date.parse(since))) fail(400, 'Paramètre « since » invalide.');
    const rows = await query<Row>(
      `SELECT id, type, message, order_id, created_at FROM notifications
       WHERE ($1 = 'admin' OR audience @> ARRAY[$1]::text[])
        AND ($2::timestamptz IS NULL OR created_at > $2)
       ORDER BY created_at DESC LIMIT 50`,
      [staff.role, since],
    );
    return json(rows.map((item) => ({
      id: Number(item.id), type: item.type, message: item.message,
      orderId: item.order_id === null ? null : Number(item.order_id), createdAt: new Date(item.created_at).toISOString(),
    })), 200, origin);
  }

  if (parts[0] === 'kitchen' && parts[1] === 'orders') {
    const cook = requireRole(user, 'kitchen', 'admin');
    if (parts.length === 2 && method === 'GET') {
      const rows = await query<Row>(
        `SELECT id FROM orders WHERE paid_at IS NOT NULL AND (
           status IN ('received','preparing') OR (status = 'ready' AND ready_at > NOW() - INTERVAL '30 minutes')
         ) ORDER BY paid_at, id`,
      );
      return json(await Promise.all(rows.map((row) => kitchenView(Number(row.id)))), 200, origin);
    }
    if (parts[2] && /^\d+$/.test(parts[2]) && parts.length === 3 && method === 'GET') {
      const order = await one<Row>(`SELECT id, paid_at, status FROM orders WHERE id = $1`, [toId(parts[2])]);
      if (!order?.paid_at || !['received', 'preparing', 'ready'].includes(order.status)) fail(404, "Cette commande n'est plus en cuisine.");
      return json(await kitchenView(Number(order.id)), 200, origin);
    }
    if (parts[2] && /^\d+$/.test(parts[2]) && parts[3] && method === 'POST') {
      const orderId = toId(parts[2]);
      if (parts[3] === 'start') {
        await transaction((tx) => eventOrder(tx, orderId, ['received'], 'preparing', 'started', 'Préparation commencée', cook));
        return json(await kitchenView(orderId), 200, origin);
      }
      if (parts[3] === 'ready') {
        await transaction(async (tx) => {
          const order = await oneIn<Row>(tx, `SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
          if (!order || order.status !== 'preparing') fail(409, "Commencez la préparation avant de la marquer prête.");
          await eventOrder(tx, orderId, ['preparing'], 'ready', 'ready', 'Commande prête', cook);
          await notify(tx, 'order_ready', `Commande #${order.number} prête — Table ${order.table_number}`, orderId, ['waiter']);
        });
        return json(await kitchenView(orderId), 200, origin);
      }
      if (parts[3] === 'items' && parts[4] && parts[5] === 'issue') {
        const body = await parseBody(request);
        const message = text(body.message, 160, 'Décrivez le problème.');
        await reportIssue(orderId, toId(parts[4]), message!, cook);
        return json(await kitchenView(orderId), 200, origin);
      }
    }
  }
  if (path === '/kitchen/stats' && method === 'GET') {
    requireRole(user, 'kitchen', 'admin');
    const row = await one<{ average: number | null }>(
      `SELECT ROUND(AVG(EXTRACT(EPOCH FROM (ready_at - started_at)) / 60)::numeric, 1) AS average
       FROM orders WHERE ready_at >= DATE_TRUNC('day', NOW()) AND started_at IS NOT NULL`,
    );
    return json({ avgPrepMinutes: row?.average === null ? null : Number(row?.average) }, 200, origin);
  }

  if (parts[0] === 'admin') {
    const admin = requireRole(user, 'admin');
    const result = await handleAdminApi(request, url, parts.slice(1), admin, origin);
    if (result) return result;
  }

  fail(404, 'Route introuvable.');
}

export async function handleApiRequest(request: Request): Promise<Response> {
  const origin = cleanOrigin(request);
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status, origin);
    if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
      return json({ error: 'Cette valeur est déjà utilisée.' }, 409, origin);
    }

    console.error(error);
    return json({ error: 'Erreur interne du serveur.' }, 500, origin);
  }
}

export const GET = (request: Request) => handleApiRequest(request);
export const POST = (request: Request) => handleApiRequest(request);
export const PATCH = (request: Request) => handleApiRequest(request);
export const DELETE = (request: Request) => handleApiRequest(request);
export const OPTIONS = (request: Request) => handleApiRequest(request);

async function listOrders(url: URL, staff: AuthUser) {
  const q = url.searchParams;
  const filters: string[] = [];
  const values: unknown[] = [];
  const add = (condition: string, value: unknown) => {
    values.push(value);
    filters.push(condition.replace('?', `$${values.length}`));
  };
  const paid = parseBool(q.get('paid'));
  const status = q.get('status');
  if (status) {
    if (!ORDER_STATUSES.includes(status as OrderStatus)) fail(400, 'Statut de commande invalide.');
    add('o.status = ?', status);
  } else if (paid !== false) {
    filters.push("o.status != 'pending_payment'");
  }
  if (q.get('source')) {
    if (!['client', 'assisted'].includes(q.get('source')!)) fail(400, 'Origine invalide.');
    add('o.source = ?', q.get('source'));
  }
  if (q.get('method')) {
    if (!['mobile_money', 'card', 'cash', 'other'].includes(q.get('method')!)) fail(400, 'Moyen de paiement invalide.');
    add(`EXISTS (SELECT 1 FROM payments py WHERE py.order_id = o.id AND py.method = ?)`, q.get('method'));
  }
  if (paid === true) filters.push('o.paid_at IS NOT NULL');
  if (paid === false) filters.push('o.paid_at IS NULL');
  if (q.get('tableNumber')) add('o.table_number = ?', toId(q.get('tableNumber')));
  if (q.get('waiterId')) add('o.waiter_id = ?', toId(q.get('waiterId')));
  if (q.get('date')) {
    const dateValue = q.get('date')!;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) fail(400, 'Date invalide.');
    const from = new Date(`${dateValue}T00:00:00Z`);
    if (Number.isNaN(from.getTime()) || from.toISOString().slice(0, 10) !== dateValue) fail(400, 'Date invalide.');
    values.push(from.toISOString());
    filters.push(`o.created_at >= $${values.length}`);
    const to = new Date(from);
    to.setUTCDate(to.getUTCDate() + 1);
    values.push(to.toISOString());
    filters.push(`o.created_at < $${values.length}`);
  }
  if (q.get('q')) {
    const search = text(q.get('q'), 80)!;
    const table = /^table\s*(\d+)$/i.exec(search);
    if (table) add('o.table_number = ?', Number(table[1]));
    else if (/^#?\s*\d+$/.test(search)) {
      values.push(Number(search.replace(/\D/g, '')));
      const parameter = `$${values.length}`;
      filters.push(`(o.number = ${parameter} OR o.table_number = ${parameter})`);
    }
    else {
      values.push(`%${search}%`);
      filters.push(`(o.customer_name ILIKE $${values.length} OR o.customer_phone ILIKE $${values.length})`);
    }
  }
  const rows = await query<Row>(
    `SELECT o.id FROM orders o ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''}
     ORDER BY o.created_at DESC, o.id DESC LIMIT 200`,
    values,
  );
  return Promise.all(rows.map((row) => orderView(Number(row.id), roleView(staff))));
}

async function settlePayment(paymentId: number, outcome: 'success' | 'failed' | 'cancelled') {
  await transaction(async (tx) => {
    const payment = await oneIn<Row>(tx, `SELECT * FROM payments WHERE id = $1 FOR UPDATE`, [paymentId]);
    if (!payment) fail(404, 'Paiement introuvable.');
    if (payment.status !== 'pending') fail(409, "Ce paiement n'est plus en attente.");
    if (outcome === 'success') {
      await confirmPayment(tx, paymentId);
      return;
    }
    await tx.query(`UPDATE payments SET status = $1 WHERE id = $2`, [outcome, paymentId]);
    await addEvent(tx, Number(payment.order_id), 'payment_failed', outcome === 'failed' ? 'Paiement échoué' : 'Paiement annulé');
  });
}

async function changeTable(orderId: number, tableNumber: number, actor: AuthUser | null) {
  await transaction(async (tx) => {
    await assertActiveTable(tx, tableNumber);
    const order = await oneIn<Row>(tx, `SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
    if (!order) fail(404, 'Commande introuvable.');
    if (order.status === 'served' || order.status === 'cancelled') fail(409, 'Cette commande ne peut plus changer de table.');
    if (order.table_number === tableNumber) return;
    const settings = await getSettings();
    if (!settings.rules.allowTableChangeUntilServed && ['preparing', 'ready'].includes(order.status)) {
      fail(409, "Le changement de table n'est plus possible pour cette commande.");
    }
    await tx.query(`UPDATE orders SET table_number = $1 WHERE id = $2`, [tableNumber, orderId]);
    const label = `Table ${order.table_number} → Table ${tableNumber}`;
    await addEvent(tx, orderId, 'table_changed', label, actor);
    if (order.paid_at) {
      const audience: Role[] = order.status === 'preparing' ? ['waiter', 'kitchen', 'admin'] : ['waiter', 'admin'];
      await notify(tx, 'table_changed', `Commande #${order.number} déplacée — ${label}`, orderId, audience);
    }
  });
}

async function cancelOrder(orderId: number, reason: string, actor: AuthUser) {
  await transaction(async (tx) => {
    const order = await oneIn<Row>(tx, `SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
    if (!order) fail(404, 'Commande introuvable.');
    if (order.status === 'served' || order.status === 'cancelled') fail(409, 'Cette commande ne peut plus être annulée.');
    const settings = await getSettings();
    if (actor.role === 'waiter' && !settings.rules.waiterCanCancel) {
      fail(403, "Vous n'avez pas le droit d'annuler une commande.");
    }
    if (actor.role === 'waiter' && settings.rules.allowCancelBeforePreparation && ['preparing', 'ready'].includes(order.status)) {
      fail(409, 'La préparation a commencé : seul un administrateur peut annuler.');
    }
    await tx.query(`UPDATE orders SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1`, [orderId]);
    if (order.paid_at) {
      const lines = await allIn<Row>(tx, `SELECT item_id, quantity FROM order_items WHERE order_id = $1`, [orderId]);
      for (const line of lines) await moveStock(tx, Number(line.item_id), Number(line.quantity), 'cancel', actor, orderId, reason);
    }
    await tx.query(`UPDATE payments SET status = 'refunded' WHERE order_id = $1 AND status = 'success'`, [orderId]);
    await tx.query(`UPDATE payments SET status = 'cancelled' WHERE order_id = $1 AND status = 'pending'`, [orderId]);
    await addEvent(tx, orderId, 'cancelled', `Commande annulée : ${reason}`, actor);
  });
}

async function addOrderItems(orderId: number, body: Row, actor: AuthUser) {
  await transaction(async (tx) => {
    const order = await oneIn<Row>(tx, `SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
    if (!order || !order.paid_at || !['received', 'preparing', 'ready'].includes(order.status)) {
      fail(409, "On ne peut plus ajouter d'articles à cette commande.");
    }
    const method = validatePaymentMethod(body.payment?.method);
    if (method !== 'cash' && method !== 'other') fail(400, 'Moyen de paiement invalide.');
    const settings = await getSettings();
    if (!settings.paymentMethods[method]) fail(400, "Ce moyen de paiement n'est pas proposé.");
    const lines = await pricedLines(tx, body.items);
    const amounts = totals(order.subtotal + lines.reduce((sum, line) => sum + line.total, 0), Number(order.vat_rate));
    const extra = amounts.total - order.total;
    const received = body.payment.amountReceived ?? null;
    if (received !== null && (!Number.isInteger(received) || received < extra)) fail(400, 'Montant reçu insuffisant.');
    for (const line of lines) {
      await tx.query(
        `INSERT INTO order_items (order_id, item_id, name, unit_price, quantity, total) VALUES ($1,$2,$3,$4,$5,$6)`,
        [orderId, line.item.id, line.item.name, line.unitPrice, line.quantity, line.total],
      );
    }
    await tx.query(
      `UPDATE orders SET subtotal=$1, vat=$2, total=$3, status=CASE WHEN status='ready' THEN 'preparing' ELSE status END,
       ready_at=CASE WHEN status='ready' THEN NULL ELSE ready_at END WHERE id=$4`,
      [amounts.subtotal, amounts.vat, amounts.total, orderId],
    );
    await tx.query(
      `INSERT INTO payments (order_id, method, provider, status, amount, reference, amount_received, change_due)
       VALUES ($1,$2,$3,'success',$4,$5,$6,$7)`,
      [orderId, method, method === 'cash' ? 'cash' : 'manual', extra, paymentReference(), received, received === null ? null : received - extra],
    );
    for (const line of lines) await moveStock(tx, Number(line.item.id), -line.quantity, 'order', actor, orderId);
    await tx.query(`UPDATE invoices SET total=$1 WHERE order_id=$2`, [amounts.total, orderId]);
    const label = lines.map((line) => `+${line.quantity} × ${line.item.name}`).join(', ');
    await addEvent(tx, orderId, 'items_added', label, actor);
    await notify(tx, 'new_order', `Ajout sur la commande #${order.number} — Table ${order.table_number} : ${label}`, orderId, ['kitchen']);
  });
}

async function reportIssue(orderId: number, orderItemId: number, message: string, actor: AuthUser) {
  await transaction(async (tx) => {
    const order = await oneIn<Row>(tx, `SELECT * FROM orders WHERE id = $1`, [orderId]);
    if (!order || !['received', 'preparing', 'ready'].includes(order.status)) fail(404, "Cette commande n'est plus en cuisine.");
    const line = await oneIn<Row>(tx, `SELECT * FROM order_items WHERE id=$1 AND order_id=$2`, [orderItemId, orderId]);
    if (!line) fail(404, 'Article introuvable.');
    await tx.query(`UPDATE order_items SET issue=$1 WHERE id=$2`, [message, orderItemId]);
    await addEvent(tx, orderId, 'item_issue', `Problème : ${line.name} — ${message}`, actor);
    await notify(tx, 'item_issue', `Commande #${order.number} : problème avec ${line.name} (${message}).`, orderId, ['waiter', 'admin']);
  });
}

async function initCinetPay(paymentId: number, method: PaymentMethod) {
  const payment = await one<Row>(`SELECT p.*, o.number, o.total, o.customer_name, o.customer_phone FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.id=$1`, [paymentId]);
  if (!payment) fail(404, 'Paiement introuvable.');
  const settings = await getSettings();
  let response: Response;
  try {
    response = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
      apikey: process.env.CINETPAY_APIKEY,
      site_id: process.env.CINETPAY_SITE_ID,
      transaction_id: payment.reference,
      amount: Math.ceil(payment.total / 100),
      currency: settings.currencyCode,
      description: `Commande ${payment.number} ${settings.restaurantName}`,
      notify_url: `${publicUrl()}/payments/cinetpay/notify`,
      return_url: `${publicUrl()}/payments/cinetpay/return`,
      channels: method === 'card' ? 'CREDIT_CARD' : 'MOBILE_MONEY',
      lang: 'fr',
      customer_name: payment.customer_name || 'Client',
      customer_surname: payment.customer_name || 'Client',
      customer_phone_number: payment.customer_phone || '',
      customer_email: settings.email,
      customer_address: settings.address,
      customer_city: 'Kinshasa',
      customer_country: 'CD',
      customer_state: 'CD',
      customer_zip_code: '00000',
      }),
    });
  } catch {
    await settlePayment(paymentId, 'failed');
    fail(502, 'Le service de paiement est indisponible. Réessayez dans un instant.');
  }
  const result = await response.json().catch(() => ({})) as Row;
  if (result?.code !== '201' || !result.data?.payment_url) {
    await settlePayment(paymentId, 'failed');
    fail(502, 'Le service de paiement est indisponible. Réessayez dans un instant.');
  }
  return String(result.data.payment_url);
}

async function verifyCinetPay(paymentId: number) {
  const payment = await one<Row>(`SELECT p.*, o.total FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.id=$1`, [paymentId]);
  if (!payment || payment.provider !== 'cinetpay' || payment.status !== 'pending') return;
  const response = await fetch('https://api-checkout.cinetpay.com/v2/payment/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      apikey: process.env.CINETPAY_APIKEY, site_id: process.env.CINETPAY_SITE_ID, transaction_id: payment.reference,
    }),
  });
  const result = await response.json() as Row;
  if (result.data?.status === 'ACCEPTED' && Number(result.data.amount) >= Math.ceil(payment.total / 100)) {
    await settlePayment(paymentId, 'success');
  } else if (result.data?.status === 'ACCEPTED') {
    await settlePayment(paymentId, 'failed');
  } else if (['REFUSED', 'CANCELED'].includes(result.data?.status)) {
    await settlePayment(paymentId, 'failed');
  }
}

