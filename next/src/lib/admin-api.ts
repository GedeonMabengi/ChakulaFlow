import { randomBytes } from 'node:crypto';
import type { QueryResultRow } from '@neondatabase/serverless';
import type { AuthUser, Role } from './auth';
import { hashPassword, normEmail, normPhone, publicUser, requireRole } from './auth';
import { one, query, transaction } from './db';
import { fail, json, noContent, text, toId } from './http';
import { getSettings } from './settings';
import { invoiceDoc } from './views';

type Row = QueryResultRow;
const isInt = (value: unknown, min = 0, max = 1_000_000_000): value is number =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
const roles: Role[] = ['client', 'waiter', 'kitchen', 'admin'];
const paymentMethods = ['mobile_money', 'card', 'cash', 'other'];
const paymentStatuses = ['pending', 'success', 'failed', 'cancelled', 'refunded'];
const stockTypes = ['order', 'restock', 'adjustment', 'loss', 'cancel'];

async function body(request: Request) {
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, 'Corps de requête JSON invalide.');
    return value as Row;
  } catch {
    return fail(400, 'Corps de requête JSON invalide.');
  }
}

function itemView(item: Row) {
  return {
    id: Number(item.id), categoryId: Number(item.category_id), name: item.name, description: item.description,
    price: item.price, promoPrice: item.promo_price, imageUrl: item.image_url, available: item.available,
    stock: item.stock, alertThreshold: item.alert_threshold, prepMinutes: item.prep_minutes, position: item.position,
  };
}

function paymentView(payment: Row) {
  return {
    id: Number(payment.id), method: payment.method, provider: payment.provider, status: payment.status,
    amount: payment.amount, reference: payment.reference, orderId: Number(payment.order_id),
    orderNumber: Number(payment.order_number), amountReceived: payment.amount_received,
    change: payment.change_due, createdAt: new Date(payment.created_at).toISOString(),
  };
}

function invoiceView(invoice: Row) {
  return {
    id: Number(invoice.id), number: invoice.number, orderId: Number(invoice.order_id),
    orderNumber: Number(invoice.order_number), total: invoice.total, createdAt: new Date(invoice.created_at).toISOString(),
  };
}

function dateBound(value: string | null, end = false) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(400, 'Date invalide (format AAAA-MM-JJ).');
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    fail(400, 'Date invalide (format AAAA-MM-JJ).');
  }
  if (end) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString();
}

function addDateFilters(where: string[], values: unknown[], queryParams: URLSearchParams, column: string) {
  const from = dateBound(queryParams.get('from'));
  const to = dateBound(queryParams.get('to'), true);
  if (from) {
    values.push(from);
    where.push(`${column} >= $${values.length}`);
  }
  if (to) {
    values.push(to);
    where.push(`${column} < $${values.length}`);
  }
}

async function dashboard(origin: string) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const from = today.toISOString();
  const week = new Date(today);
  week.setUTCDate(week.getUTCDate() - 6);
  const [revenue, countRows, items, avgPrep, top] = await Promise.all([
    one<Row>(
      `SELECT COALESCE(SUM(total) FILTER (WHERE paid_at >= $1),0) AS today,
              COALESCE(SUM(total) FILTER (WHERE paid_at >= $2),0) AS week,
              COUNT(*) FILTER (WHERE paid_at >= $1) AS orders
       FROM orders WHERE paid_at IS NOT NULL AND status != 'cancelled'`,
      [from, week.toISOString()],
    ),
    query<Row>(
      `SELECT status, COUNT(*) AS count FROM orders
       WHERE created_at >= $1 OR status IN ('received','preparing','ready') GROUP BY status`,
      [from],
    ),
    query<Row>(`SELECT * FROM items WHERE deleted=FALSE ORDER BY name`),
    one<Row>(
      `SELECT ROUND(AVG(EXTRACT(EPOCH FROM (ready_at-started_at))/60)::numeric,1) AS value
       FROM orders WHERE ready_at >= $1 AND started_at IS NOT NULL`,
      [from],
    ),
    query<Row>(
      `SELECT oi.item_id AS "itemId", oi.name, SUM(oi.quantity)::int AS quantity, SUM(oi.total)::int AS revenue
       FROM order_items oi JOIN orders o ON o.id=oi.order_id
       WHERE o.paid_at >= $1 AND o.status!='cancelled'
       GROUP BY oi.item_id, oi.name ORDER BY quantity DESC, revenue DESC LIMIT 5`,
      [from],
    ),
  ]);
  const counts: Record<string, number> = {
    pending_payment: 0, received: 0, preparing: 0, ready: 0, served: 0, cancelled: 0,
  };
  for (const row of countRows) counts[row.status] = Number(row.count);
  return json({
    revenueToday: Number(revenue?.today ?? 0), revenueWeek: Number(revenue?.week ?? 0),
    ordersToday: Number(revenue?.orders ?? 0), counts,
    lowStock: items.filter((item) => item.stock > 0 && item.stock <= item.alert_threshold).map(itemView),
    outOfStock: items.filter((item) => item.stock <= 0).map(itemView),
    avgPrepMinutes: avgPrep?.value === null ? null : Number(avgPrep?.value),
    topItems: top.map((item) => ({ ...item, itemId: Number(item.itemId), quantity: Number(item.quantity), revenue: Number(item.revenue) })),
  }, 200, origin);
}

async function updateItemFields(input: Row, partial: boolean) {
  const fields: Record<string, unknown> = {};
  const has = (key: string) => input[key] !== undefined;
  if (!partial || has('name')) fields.name = text(input.name, 100, "Le nom de l'article est obligatoire.");
  if (!partial || has('categoryId')) {
    if (!Number.isInteger(input.categoryId) || !await one(`SELECT id FROM categories WHERE id=$1`, [input.categoryId])) {
      fail(400, 'Catégorie inconnue.');
    }
    fields.category_id = input.categoryId;
  }
  if (!partial || has('price')) {
    if (!isInt(input.price)) fail(400, 'Le prix doit être un entier positif (en centimes).');
    fields.price = input.price;
  }
  if (has('description')) fields.description = text(input.description, 500) ?? '';
  if (has('promoPrice')) {
    if (input.promoPrice !== null && !isInt(input.promoPrice)) fail(400, 'Prix promotionnel invalide.');
    fields.promo_price = input.promoPrice;
  }
  if (has('imageUrl')) fields.image_url = text(input.imageUrl, 5_000_000);
  if (has('available')) {
    if (typeof input.available !== 'boolean') fail(400, 'Disponibilité invalide.');
    fields.available = input.available;
  }
  if (has('stock')) {
    if (!isInt(input.stock)) fail(400, 'Stock invalide.');
    fields.stock = input.stock;
  }
  if (has('alertThreshold')) {
    if (!isInt(input.alertThreshold)) fail(400, "Seuil d'alerte invalide.");
    fields.alert_threshold = input.alertThreshold;
  }
  if (has('prepMinutes')) {
    if (input.prepMinutes !== null && !isInt(input.prepMinutes, 0, 600)) fail(400, 'Temps de préparation invalide.');
    fields.prep_minutes = input.prepMinutes;
  }
  if (has('position')) {
    if (!isInt(input.position)) fail(400, 'Position invalide.');
    fields.position = input.position;
  }
  return fields;
}

async function updateStock(itemId: number, delta: number, type: string, reason: string | null, actor: AuthUser) {
  await transaction(async (tx) => {
    const item = await tx.query<Row>(`SELECT * FROM items WHERE id=$1 AND deleted=FALSE FOR UPDATE`, [itemId]);
    const current = item.rows[0];
    if (!current) fail(404, 'Article introuvable.');
    if (delta < 0 && current.stock + delta < 0) fail(409, `Stock insuffisant : il reste ${current.stock} ${current.name}.`);
    await tx.query(`UPDATE items SET stock=stock+$1 WHERE id=$2`, [delta, itemId]);
    await tx.query(
      `INSERT INTO stock_movements (item_id,delta,type,reason,user_name) VALUES ($1,$2,$3,$4,$5)`,
      [itemId, delta, type, reason, actor.name],
    );
  });
}

async function adminTables() {
  const rows = await query<Row>(`SELECT * FROM dining_tables ORDER BY number`);
  return Promise.all(rows.map(async (table) => ({
    id: Number(table.id), number: table.number, qrToken: table.qr_token, active: table.active,
    state: await tableState(table.number),
  })));
}

async function tableState(number: number) {
  const rows = await query<Row>(
    `SELECT status FROM orders WHERE table_number=$1 AND (
       status IN ('received','preparing','ready')
       OR (status='pending_payment' AND created_at>NOW()-INTERVAL '45 minutes')
       OR (status='served' AND served_at>NOW()-INTERVAL '45 minutes')
     )`,
    [number],
  );
  if (rows.some((item) => item.status === 'ready')) return 'ready';
  if (rows.some((item) => item.status === 'received' || item.status === 'preparing')) return 'ordering';
  return rows.length ? 'occupied' : 'free';
}

async function settingsUpdate(input: Row) {
  const current = await getSettings();
  const allowed = ['restaurantName', 'logoUrl', 'currency', 'currencyCode', 'vatRate', 'paymentMethods', 'address', 'phone', 'email', 'hours', 'rules', 'notifications'];
  const update: Row = {};
  for (const key of allowed) if (input[key] !== undefined) update[key] = input[key];
  if (update.restaurantName !== undefined && !text(update.restaurantName, 80)) fail(400, 'Le nom du restaurant est requis.');
  if (update.vatRate !== undefined && (typeof update.vatRate !== 'number' || update.vatRate < 0 || update.vatRate > 1)) fail(400, 'TVA invalide.');
  if (update.paymentMethods !== undefined) {
    for (const key of Object.keys(update.paymentMethods)) {
      if (!['mobile_money', 'card', 'cash', 'other'].includes(key) || typeof update.paymentMethods[key] !== 'boolean') {
        fail(400, 'Moyen de paiement invalide.');
      }
    }
  }
  if (update.rules?.lateMinutes !== undefined && !isInt(update.rules.lateMinutes, 1, 600)) fail(400, 'Délai de retard invalide.');
  const merged = {
    ...current,
    ...update,
    paymentMethods: { ...current.paymentMethods, ...update.paymentMethods },
    rules: { ...current.rules, ...update.rules },
    notifications: { ...current.notifications, ...update.notifications },
    restaurantId: current.restaurantId,
    cinetpayConfigured: current.cinetpayConfigured,
    demoPayments: current.demoPayments,
  };
  await query(
    `INSERT INTO settings (key,value) VALUES ('main',$1::jsonb)
     ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`,
    [JSON.stringify(merged)],
  );
  return merged;
}

export async function handleAdminApi(request: Request, url: URL, parts: string[], user: AuthUser, origin: string): Promise<Response | null> {
  requireRole(user, 'admin');
  const method = request.method.toUpperCase();
  const [resource, id, action] = parts;

  if (resource === 'dashboard' && method === 'GET') return dashboard(origin);

  if (resource === 'uploads' && method === 'POST') {
    const input = await body(request);
    const mime = input.mime;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
      fail(400, "Format d'image non pris en charge (JPEG, PNG ou WebP).");
    }
    if (typeof input.data !== 'string') fail(400, 'Image manquante.');
    const bytes = Buffer.from(input.data, 'base64');
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) fail(413, 'Image trop lourde ou invalide (5 Mo maximum).');
    const valid = mime === 'image/jpeg'
      ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : mime === 'image/png'
        ? bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
        : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
    if (!valid) fail(400, "Le contenu de l'image ne correspond pas au format annoncé.");
    const upload = await one<Row>(
      `INSERT INTO uploads (mime,data) VALUES ($1,$2) RETURNING id`,
      [mime, bytes],
    );
    const baseUrl = process.env.PUBLIC_URL
      || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : new URL(request.url).origin);
    return json({ url: `${baseUrl}/uploads/${upload!.id}` }, 201, origin);
  }

  if (resource === 'items') {
    if (!id && method === 'GET') {
      const filters: string[] = ['deleted=FALSE'];
      const values: unknown[] = [];
      const q = url.searchParams;
      if (q.get('q')) { values.push(`%${text(q.get('q'), 80)}%`); filters.push(`name ILIKE $${values.length}`); }
      if (q.get('categoryId')) { values.push(toId(q.get('categoryId'))); filters.push(`category_id=$${values.length}`); }
      if (q.get('available') !== null && !['true', 'false'].includes(q.get('available')!)) fail(400, 'Disponibilité invalide.');
      const available = q.get('available') === null ? undefined : q.get('available') === 'true';
      if (available !== undefined) { values.push(available); filters.push(`available=$${values.length}`); }
      if (q.get('lowStock') !== null && !['true', 'false'].includes(q.get('lowStock')!)) fail(400, 'Filtre de stock invalide.');
      if (q.get('lowStock') === 'true') filters.push('stock<=alert_threshold');
      const rows = await query<Row>(`SELECT * FROM items WHERE ${filters.join(' AND ')} ORDER BY category_id,position,id`, values);
      return json(rows.map(itemView), 200, origin);
    }
    if (id && !action && method === 'GET') {
      const item = await one<Row>(`SELECT * FROM items WHERE id=$1 AND deleted=FALSE`, [toId(id)]);
      if (!item) fail(404, 'Article introuvable.');
      return json(itemView(item), 200, origin);
    }
    if (!id && method === 'POST') {
      const input = await body(request);
      const fields = await updateItemFields(input, false);
      const stock = Number(fields.stock ?? 0);
      const position = Number(fields.position ?? (await one<{ p: number } & QueryResultRow>(
        `SELECT COALESCE(MAX(position),-1)+1 AS p FROM items WHERE category_id=$1`, [fields.category_id],
      ))?.p ?? 0);
      const created = await transaction(async (tx) => {
        const result = await tx.query<Row>(
          `INSERT INTO items (category_id,name,description,price,promo_price,image_url,available,stock,alert_threshold,prep_minutes,position)
           VALUES ($1,$2,$3,$4,$5,$6,$7,0,$8,$9,$10) RETURNING id`,
          [fields.category_id, fields.name, fields.description ?? '', fields.price, fields.promo_price ?? null, fields.image_url ?? null, fields.available ?? true, fields.alert_threshold ?? 5, fields.prep_minutes ?? null, position],
        );
        if (stock) {
          await tx.query(`UPDATE items SET stock=$1 WHERE id=$2`, [stock, result.rows[0].id]);
          await tx.query(
            `INSERT INTO stock_movements (item_id,delta,type,reason,user_name) VALUES ($1,$2,'restock','Stock initial',$3)`,
            [result.rows[0].id, stock, user.name],
          );
        }
        return result.rows[0].id;
      });
      return json(itemView((await one<Row>(`SELECT * FROM items WHERE id=$1`, [created]))!), 201, origin);
    }
    if (id && !action && method === 'PATCH') {
      const itemId = toId(id);
      const current = await one<Row>(`SELECT * FROM items WHERE id=$1 AND deleted=FALSE`, [itemId]);
      if (!current) fail(404, 'Article introuvable.');
      const fields = await updateItemFields(await body(request), true);
      const stock = fields.stock;
      delete fields.stock;
      await transaction(async (tx) => {
        const keys = Object.keys(fields);
        if (keys.length) {
          const values = Object.values(fields);
          await tx.query(
            `UPDATE items SET ${keys.map((key, index) => `${key}=$${index + 1}`).join(',')} WHERE id=$${keys.length + 1}`,
            [...values, itemId],
          );
        }
        if (stock !== undefined && stock !== current.stock) {
          const delta = Number(stock) - Number(current.stock);
          await tx.query(`UPDATE items SET stock=$1 WHERE id=$2`, [stock, itemId]);
          await tx.query(
            `INSERT INTO stock_movements (item_id,delta,type,reason,user_name) VALUES ($1,$2,'adjustment','Modification de la fiche article',$3)`,
            [itemId, delta, user.name],
          );
        }
      });
      return json(itemView((await one<Row>(`SELECT * FROM items WHERE id=$1`, [itemId]))!), 200, origin);
    }
    if (id && !action && method === 'DELETE') {
      const itemId = toId(id);
      const current = await one<Row>(`SELECT id FROM items WHERE id=$1 AND deleted=FALSE`, [itemId]);
      if (!current) fail(404, 'Article introuvable.');
      const used = await one(
        `SELECT 1 FROM order_items WHERE item_id=$1 UNION ALL SELECT 1 FROM stock_movements WHERE item_id=$1 LIMIT 1`,
        [itemId],
      );
      await transaction(async (tx) => {
        if (used) await tx.query(`UPDATE items SET deleted=TRUE,available=FALSE WHERE id=$1`, [itemId]);
        else await tx.query(`DELETE FROM items WHERE id=$1`, [itemId]);
        await tx.query(`DELETE FROM favorites WHERE item_id=$1`, [itemId]);
      });
      return noContent(origin);
    }
  }

  if (resource === 'categories') {
    if (!id && method === 'GET') return json(await query(`SELECT id,name,position FROM categories ORDER BY position,id`), 200, origin);
    if (!id && method === 'POST') {
      const input = await body(request);
      const name = text(input.name, 60, 'Le nom de la catégorie est obligatoire.');
      const position = (await one<{ p: number } & QueryResultRow>(`SELECT COALESCE(MAX(position),-1)+1 AS p FROM categories`))?.p ?? 0;
      const row = await one<Row>(
        `INSERT INTO categories (name,position) VALUES ($1,$2) RETURNING id,name,position`, [name, position],
      );
      return json(row, 201, origin);
    }
    if (id === 'reorder' && method === 'POST') {
      const input = await body(request);
      if (!Array.isArray(input.ids) || !input.ids.every(Number.isInteger) || new Set(input.ids).size !== input.ids.length) {
        fail(400, 'Liste de catégories invalide.');
      }
      await transaction(async (tx) => {
        for (let i = 0; i < input.ids.length; i++) {
          const result = await tx.query(`UPDATE categories SET position=$1 WHERE id=$2`, [i, input.ids[i]]);
          if (!result.rowCount) fail(404, 'Catégorie introuvable.');
        }
      });
      return json(await query(`SELECT id,name,position FROM categories ORDER BY position,id`), 200, origin);
    }
    if (id && !action && method === 'PATCH') {
      const input = await body(request);
      const name = text(input.name, 60, 'Le nom de la catégorie est obligatoire.');
      const updated = await one<Row>(
        `UPDATE categories SET name=$1 WHERE id=$2 RETURNING id,name,position`, [name, toId(id)],
      );
      if (!updated) fail(404, 'Catégorie introuvable.');
      return json(updated, 200, origin);
    }
    if (id && !action && method === 'DELETE') {
      const categoryId = toId(id);
      if (!await one(`SELECT id FROM categories WHERE id=$1`, [categoryId])) fail(404, 'Catégorie introuvable.');
      if (await one(`SELECT id FROM items WHERE category_id=$1`, [categoryId])) {
        fail(409, 'Cette catégorie contient des articles.');
      }
      await query(`DELETE FROM categories WHERE id=$1`, [categoryId]);
      return noContent(origin);
    }
  }

  if (resource === 'stock') {
    if (id && action === 'adjust' && method === 'POST') {
      const itemId = toId(id);
      const input = await body(request);
      if (!Number.isInteger(input.delta) || input.delta === 0 || Math.abs(input.delta) > 100_000) fail(400, 'Quantité invalide.');
      if (!['restock', 'adjustment', 'loss'].includes(input.type)) fail(400, 'Type de mouvement invalide.');
      if (input.type === 'restock' && input.delta < 0) fail(400, 'Un réapprovisionnement doit être positif.');
      if (input.type === 'loss' && input.delta > 0) fail(400, 'Une perte doit être négative.');
      await updateStock(itemId, input.delta, input.type, text(input.reason, 200), user);
      const item = await one<Row>(`SELECT * FROM items WHERE id=$1`, [itemId]);
      if (!item) fail(404, 'Article introuvable.');
      return json(itemView(item), 200, origin);
    }
    if (id === 'movements' && method === 'GET') {
      const where: string[] = [];
      const values: unknown[] = [];
      const params = url.searchParams;
      if (params.get('itemId')) { values.push(toId(params.get('itemId'))); where.push(`m.item_id=$${values.length}`); }
      if (params.get('type')) {
        if (!stockTypes.includes(params.get('type')!)) fail(400, 'Type de mouvement invalide.');
        values.push(params.get('type')); where.push(`m.type=$${values.length}`);
      }
      addDateFilters(where, values, params, 'm.created_at');
      const rows = await query<Row>(
        `SELECT m.*,i.name AS item_name,o.number AS order_number FROM stock_movements m
         JOIN items i ON i.id=m.item_id LEFT JOIN orders o ON o.id=m.order_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY m.created_at DESC,m.id DESC LIMIT 500`,
        values,
      );
      return json(rows.map((row) => ({
        id: Number(row.id), itemId: Number(row.item_id), itemName: row.item_name, delta: row.delta, type: row.type,
        reason: row.reason, userName: row.user_name, orderNumber: row.order_number === null ? null : Number(row.order_number),
        createdAt: new Date(row.created_at).toISOString(),
      })), 200, origin);
    }
  }

  if (resource === 'users') {
    if (!id && method === 'GET') {
      const where: string[] = [];
      const values: unknown[] = [];
      const params = url.searchParams;
      if (params.get('role')) {
        if (!roles.includes(params.get('role') as Role)) fail(400, 'Rôle invalide.');
        values.push(params.get('role')); where.push(`role=$${values.length}`);
      }
      if (params.get('q')) {
        values.push(`%${text(params.get('q'), 80)}%`);
        where.push(`(name ILIKE $${values.length} OR email ILIKE $${values.length} OR phone ILIKE $${values.length})`);
      }
      const rows = await query<Row>(
        `SELECT id,name,email,phone,role,active,created_at FROM users ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY name`,
        values,
      );
      return json(rows.map((row) => publicUser({ ...row, created_at: new Date(row.created_at).toISOString() } as AuthUser)), 200, origin);
    }
    if (!id && method === 'POST') {
      const input = await body(request);
      const name = text(input.name, 80, 'Le nom est obligatoire.');
      const email = normEmail(text(input.email, 120));
      const phone = normPhone(text(input.phone, 30));
      if (!email && !phone) fail(400, 'Indiquez un email ou un numéro de téléphone.');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Email invalide.');
      if (phone && !/^\+?\d{6,15}$/.test(phone)) fail(400, 'Numéro de téléphone invalide.');
      if (!roles.includes(input.role)) fail(400, 'Rôle invalide.');
      if (typeof input.password !== 'string' || input.password.length < 6 || input.password.length > 200) fail(400, 'Mot de passe invalide.');
      const row = await one<Row>(
        `INSERT INTO users (name,email,phone,role,password_hash) VALUES ($1,$2,$3,$4,$5)
         RETURNING id,name,email,phone,role,active,created_at`,
        [name, email, phone, input.role, hashPassword(input.password)],
      );
      return json(publicUser({ ...row, created_at: new Date(row!.created_at).toISOString() } as AuthUser), 201, origin);
    }
    if (id && action === 'reset-password' && method === 'POST') {
      const temporaryPassword = randomBytes(7).toString('base64url').slice(0, 10);
      const result = await query(
        `UPDATE users SET password_hash=$1 WHERE id=$2 RETURNING id`,
        [hashPassword(temporaryPassword), toId(id)],
      );
      if (!result.length) fail(404, 'Utilisateur introuvable.');
      await query(`DELETE FROM sessions WHERE user_id=$1`, [toId(id)]);
      return json({ temporaryPassword }, 200, origin);
    }
    if (id && !action && method === 'PATCH') {
      const userId = toId(id);
      const current = await one<Row>(`SELECT * FROM users WHERE id=$1`, [userId]);
      if (!current) fail(404, 'Utilisateur introuvable.');
      const input = await body(request);
      const fields: Record<string, unknown> = {};
      if (input.name !== undefined) fields.name = text(input.name, 80, 'Le nom est obligatoire.');
      if (input.email !== undefined) fields.email = normEmail(text(input.email, 120));
      if (input.phone !== undefined) fields.phone = normPhone(text(input.phone, 30));
      if (typeof fields.email === 'string' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) fail(400, 'Email invalide.');
      if (typeof fields.phone === 'string' && !/^\+?\d{6,15}$/.test(fields.phone)) fail(400, 'Numéro de téléphone invalide.');
      if (input.role !== undefined) {
        if (!roles.includes(input.role)) fail(400, 'Rôle invalide.');
        if (userId === user.id && input.role !== 'admin') fail(409, 'Vous ne pouvez pas retirer votre propre rôle administrateur.');
        fields.role = input.role;
      }
      if (input.active !== undefined) {
        if (typeof input.active !== 'boolean') fail(400, 'Statut invalide.');
        if (userId === user.id && !input.active) fail(409, 'Vous ne pouvez pas désactiver votre propre compte.');
        fields.active = input.active;
      }
      const updatedEmail = fields.email === undefined ? current.email : fields.email;
      const updatedPhone = fields.phone === undefined ? current.phone : fields.phone;
      if (!updatedEmail && !updatedPhone) fail(400, 'Indiquez un email ou un numéro de téléphone.');
      const keys = Object.keys(fields);
      if (keys.length) {
        await query(
          `UPDATE users SET ${keys.map((key, i) => `${key}=$${i + 1}`).join(',')} WHERE id=$${keys.length + 1}`,
          [...Object.values(fields), userId],
        );
      }
      if (fields.active === false) await query(`DELETE FROM sessions WHERE user_id=$1`, [userId]);
      const row = await one<Row>(
        `SELECT id,name,email,phone,role,active,created_at FROM users WHERE id=$1`, [userId],
      );
      return json(publicUser({ ...row, created_at: new Date(row!.created_at).toISOString() } as AuthUser), 200, origin);
    }
    if (id && !action && method === 'DELETE') {
      const userId = toId(id);
      if (userId === user.id) fail(409, 'Vous ne pouvez pas supprimer votre propre compte.');
      if (!await one(`SELECT id FROM users WHERE id=$1`, [userId])) fail(404, 'Utilisateur introuvable.');
      if (await one(`SELECT id FROM orders WHERE customer_id=$1 OR waiter_id=$1 LIMIT 1`, [userId])) {
        fail(409, 'Cet utilisateur a un historique de commandes : désactivez-le plutôt.');
      }
      await query(`DELETE FROM users WHERE id=$1`, [userId]);
      return noContent(origin);
    }
  }

  if (resource === 'tables') {
    if (!id && method === 'GET') return json(await adminTables(), 200, origin);
    if (!id && method === 'POST') {
      const input = await body(request);
      if (!isInt(input.number, 1, 9999)) fail(400, 'Numéro de table invalide.');
      const table = await one<Row>(
        `INSERT INTO dining_tables (number,qr_token) VALUES ($1,$2) RETURNING *`,
        [input.number, randomBytes(12).toString('base64url')],
      );
      return json({ ...table, id: Number(table!.id), number: table!.number, qrToken: table!.qr_token, active: table!.active, state: 'free' }, 201, origin);
    }
    if (id && action === 'qr' && method === 'POST') {
      const table = await one<Row>(
        `UPDATE dining_tables SET qr_token=$1 WHERE id=$2 RETURNING *`,
        [randomBytes(12).toString('base64url'), toId(id)],
      );
      if (!table) fail(404, 'Table introuvable.');
      return json({ id: Number(table.id), number: table.number, qrToken: table.qr_token, active: table.active, state: await tableState(table.number) }, 200, origin);
    }
    if (id && !action && method === 'PATCH') {
      const tableId = toId(id);
      const current = await one<Row>(`SELECT * FROM dining_tables WHERE id=$1`, [tableId]);
      if (!current) fail(404, 'Table introuvable.');
      const input = await body(request);
      if (input.number !== undefined && !isInt(input.number, 1, 9999)) fail(400, 'Numéro de table invalide.');
      if (input.active !== undefined && typeof input.active !== 'boolean') fail(400, 'Statut invalide.');
      const changing = input.number !== undefined && input.number !== current.number;
      if (changing || input.active === false) {
        if (await one(
          `SELECT id FROM orders WHERE table_number=$1 AND status IN ('pending_payment','received','preparing','ready') LIMIT 1`,
          [current.number],
        )) fail(409, 'Des commandes en cours utilisent cette table.');
      }
      const table = await one<Row>(
        `UPDATE dining_tables SET number=COALESCE($1,number),active=COALESCE($2,active) WHERE id=$3 RETURNING *`,
        [input.number ?? null, input.active ?? null, tableId],
      );
      return json({ id: Number(table!.id), number: table!.number, qrToken: table!.qr_token, active: table!.active, state: await tableState(table!.number) }, 200, origin);
    }
    if (id && !action && method === 'DELETE') {
      const current = await one<Row>(`SELECT * FROM dining_tables WHERE id=$1`, [toId(id)]);
      if (!current) fail(404, 'Table introuvable.');
      if (await one(`SELECT id FROM orders WHERE table_number=$1 AND status IN ('pending_payment','received','preparing','ready') LIMIT 1`, [current.number])) {
        fail(409, 'Des commandes en cours utilisent cette table.');
      }
      await query(`DELETE FROM dining_tables WHERE id=$1`, [current.id]);
      return noContent(origin);
    }
  }

  if (resource === 'payments') {
    if (!id && method === 'GET') {
      const where: string[] = [];
      const values: unknown[] = [];
      const params = url.searchParams;
      if (params.get('status')) {
        if (!paymentStatuses.includes(params.get('status')!)) fail(400, 'Statut de paiement invalide.');
        values.push(params.get('status')); where.push(`p.status=$${values.length}`);
      }
      if (params.get('method')) {
        if (!paymentMethods.includes(params.get('method')!)) fail(400, 'Moyen de paiement invalide.');
        values.push(params.get('method')); where.push(`p.method=$${values.length}`);
      }
      addDateFilters(where, values, params, 'p.created_at');
      if (params.get('q')) {
        const search = text(params.get('q'), 80)!.replace(/^#/, '');
        values.push(`%${search}%`);
        where.push(`(p.reference ILIKE $${values.length} OR CAST(o.number AS TEXT) ILIKE $${values.length})`);
      }
      const rows = await query<Row>(
        `SELECT p.*,o.number AS order_number FROM payments p JOIN orders o ON o.id=p.order_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY p.created_at DESC,p.id DESC LIMIT 500`,
        values,
      );
      return json(rows.map(paymentView), 200, origin);
    }
    if (id && action === 'refund' && method === 'POST') {
      const paymentId = toId(id);
      const payment = await transaction(async (tx) => {
        const locked = await tx.query<Row>(
          `SELECT p.*,o.number AS order_number FROM payments p JOIN orders o ON o.id=p.order_id
           WHERE p.id=$1 FOR UPDATE OF p`,
          [paymentId],
        );
        const current = locked.rows[0];
        if (!current) fail(404, 'Paiement introuvable.');
        if (current.status !== 'success') fail(409, 'Seul un paiement réussi peut être remboursé.');
        await tx.query(`UPDATE payments SET status='refunded' WHERE id=$1`, [paymentId]);
        return { ...current, status: 'refunded' };
      });
      return json(paymentView(payment), 200, origin);
    }
  }

  if (resource === 'invoices') {
    if (!id && method === 'GET') {
      const where: string[] = [];
      const values: unknown[] = [];
      addDateFilters(where, values, url.searchParams, 'i.created_at');
      const search = url.searchParams.get('q');
      if (search) {
        values.push(`%${text(search, 80)!.replace(/^#/, '')}%`);
        where.push(`(i.number ILIKE $${values.length} OR CAST(o.number AS TEXT) ILIKE $${values.length} OR o.customer_name ILIKE $${values.length})`);
      }
      const rows = await query<Row>(
        `SELECT i.*,o.number AS order_number FROM invoices i JOIN orders o ON o.id=i.order_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY i.created_at DESC,i.id DESC LIMIT 500`,
        values,
      );
      return json(rows.map(invoiceView), 200, origin);
    }
    if (id && method === 'GET') {
      const invoice = await one<Row>(
        `SELECT i.*,o.number AS order_number FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.id=$1`,
        [toId(id)],
      );
      if (!invoice) fail(404, 'Facture introuvable.');
      const order = await one<Row>(`SELECT id,code FROM orders WHERE id=$1`, [invoice.order_id]);
      const doc = await invoiceDoc(invoice, Number(order!.id));
      return json(doc, 200, origin);
    }
  }

  if (resource === 'reports' && method === 'GET') return reports(url, origin);

  if (resource === 'settings') {
    if (!id && method === 'GET') return json(await getSettings(), 200, origin);
    if (!id && method === 'PATCH') {
      return json(await settingsUpdate(await body(request)), 200, origin);
    }
  }

  return null;
}

async function reports(url: URL, origin: string) {
  const period = url.searchParams.get('period') ?? 'week';
  const days = period === 'day' ? 1 : period === 'week' ? 7 : period === 'month' ? 30 : null;
  if (!days) fail(400, 'Période invalide (day, week ou month).');
  const from = new Date();
  from.setUTCHours(0, 0, 0, 0);
  from.setUTCDate(from.getUTCDate() - days + 1);
  const [orders, itemRows, movements, stockRows, settings] = await Promise.all([
    query<Row>(`SELECT * FROM orders WHERE paid_at >= $1 AND status!='cancelled' ORDER BY paid_at`, [from.toISOString()]),
    query<Row>(`SELECT id,name,category_id FROM items WHERE deleted=FALSE`),
    query<Row>(
      `SELECT m.*,i.name AS item_name FROM stock_movements m JOIN items i ON i.id=m.item_id WHERE m.created_at >= $1`,
      [from.toISOString()],
    ),
    query<Row>(`SELECT stock FROM items WHERE deleted=FALSE`),
    getSettings(),
  ]);
  const itemTotals = new Map<number, { itemId: number; name: string; quantity: number; revenue: number }>();
  const categories = new Map<number, { name: string; quantity: number; revenue: number }>();
  const categoryById = new Map(itemRows.map((item) => [Number(item.id), item]));
  for (const order of orders) {
    const lines = await query<Row>(`SELECT * FROM order_items WHERE order_id=$1`, [order.id]);
    for (const line of lines) {
      const id = Number(line.item_id);
      const stat = itemTotals.get(id) ?? { itemId: id, name: line.name, quantity: 0, revenue: 0 };
      stat.quantity += Number(line.quantity);
      stat.revenue += Number(line.total);
      itemTotals.set(id, stat);
      const category = categoryById.get(id);
      if (category) {
        const catId = Number(category.category_id);
        const cat = categories.get(catId) ?? { name: '', quantity: 0, revenue: 0 };
        cat.name ||= (await one<{ name: string }>(`SELECT name FROM categories WHERE id=$1`, [catId]))?.name ?? 'Autres';
        cat.quantity += Number(line.quantity);
        cat.revenue += Number(line.total);
        categories.set(catId, cat);
      }
    }
  }
  const revenue = orders.reduce((sum, order) => sum + Number(order.total), 0);
  const sales: Array<{ date: string; revenue: number; orders: number }> = [];
  for (let index = 0; index < days; index++) {
    const date = new Date(from);
    date.setUTCDate(date.getUTCDate() + index);
    const dateKey = date.toISOString().slice(0, 10);
    const dayOrders = orders.filter((order) => new Date(order.paid_at).toISOString().slice(0, 10) === dateKey);
    sales.push({ date: date.toISOString(), revenue: dayOrders.reduce((sum, order) => sum + Number(order.total), 0), orders: dayOrders.length });
  }
  const rank = [...itemTotals.values()].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue);
  const unsold = itemRows
    .filter((item) => !itemTotals.has(Number(item.id)))
    .map((item) => ({ itemId: Number(item.id), name: item.name, quantity: 0, revenue: 0 }));
  const prepTimes = orders.filter((order) => order.started_at && order.ready_at)
    .map((order) => (Date.parse(order.ready_at) - Date.parse(order.started_at)) / 60000);
  const prepAvg = prepTimes.length ? Math.round(prepTimes.reduce((a, b) => a + b, 0) / prepTimes.length) : null;
  const consumption = new Map<string, number>();
  const losses = new Map<string, number>();
  for (const movement of movements) {
    const target = movement.type === 'order' || movement.type === 'cancel'
      ? consumption
      : movement.type === 'loss' ? losses : null;
    if (target) target.set(movement.item_name, (target.get(movement.item_name) ?? 0) - Number(movement.delta));
  }
  const toList = (map: Map<string, number>) => [...map]
    .map(([name, quantity]) => ({ name, quantity }))
    .filter((entry) => entry.quantity > 0)
    .sort((a, b) => b.quantity - a.quantity);
  const served = orders.filter((order) => order.ready_at && order.served_at);
  const lateLimit = settings.rules.lateMinutes;
  return json({
    period, sales, revenue, orders: orders.length, avgBasket: orders.length ? Math.round(revenue / orders.length) : 0,
    topItems: rank.slice(0, 5), flopItems: [...unsold, ...rank.slice().reverse()].slice(0, 5),
    topCategories: [...categories.values()].sort((a, b) => b.revenue - a.revenue),
    avgPrepMinutes: prepAvg,
    avgServeMinutes: served.length ? Math.round(served.reduce((sum, order) => sum + (Date.parse(order.served_at) - Date.parse(order.ready_at)) / 60000, 0) / served.length) : null,
    cancelled: Number((await one<{ count: string }>(`SELECT COUNT(*) AS count FROM orders WHERE cancelled_at >= $1`, [from.toISOString()]))?.count ?? 0),
    late: served.filter((order) => (Date.parse(order.served_at) - Date.parse(order.ready_at)) / 60000 > lateLimit).length,
    stock: {
      consumption: toList(consumption), losses: toList(losses),
      outOfStock: stockRows.filter((item) => Number(item.stock) <= 0).length,
      highRotation: toList(consumption).slice(0, 5),
    },
  }, 200, origin);
}
