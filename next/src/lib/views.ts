import type { QueryResultRow } from '@neondatabase/serverless';
import { one, query } from './db';
import { fail } from './http';
import { getSettings } from './settings';

type Row = QueryResultRow;

function paymentSummary(payment: Row, role: string | null = null) {
  return {
    id: Number(payment.id), method: payment.method, provider: payment.provider, status: payment.status,
    amount: payment.amount, reference: role === 'waiter' ? null : payment.reference,
  };
}

export async function orderView(orderId: number, role: string | null = null) {
  const order = await one<Row>(`SELECT * FROM orders WHERE id=$1`, [orderId]);
  if (!order) fail(404, 'Commande introuvable.');
  const [lines, payments, events, waiter] = await Promise.all([
    query<Row>(
      `SELECT oi.*,i.image_url FROM order_items oi LEFT JOIN items i ON i.id=oi.item_id
       WHERE oi.order_id=$1 ORDER BY oi.id`,
      [orderId],
    ),
    query<Row>(`SELECT * FROM payments WHERE order_id=$1 ORDER BY (status='success') DESC,id DESC LIMIT 1`, [orderId]),
    query<Row>(`SELECT * FROM order_events WHERE order_id=$1 ORDER BY at,id`, [orderId]),
    order.waiter_id ? one<{ name: string }>(`SELECT name FROM users WHERE id=$1`, [order.waiter_id]) : null,
  ]);
  return {
    id: Number(order.id), number: Number(order.number), code: order.code, source: order.source, status: order.status,
    tableNumber: order.table_number, customerId: order.customer_id ? Number(order.customer_id) : null,
    customerName: order.customer_name, customerPhone: order.customer_phone,
    waiterId: order.waiter_id ? Number(order.waiter_id) : null, waiterName: waiter?.name ?? null,
    note: order.note,
    items: lines.map((line) => ({
      id: Number(line.id), itemId: Number(line.item_id), name: line.name, imageUrl: line.image_url,
      unitPrice: line.unit_price, quantity: line.quantity, total: line.total, issue: line.issue,
    })),
    subtotal: order.subtotal, vatRate: Number(order.vat_rate), vat: order.vat, discount: order.discount, total: order.total,
    payment: payments[0] ? paymentSummary(payments[0], role) : null,
    events: events.map((event) => ({
      id: Number(event.id), type: event.type, label: event.label, at: new Date(event.at).toISOString(), userName: event.user_name,
    })),
    createdAt: new Date(order.created_at).toISOString(),
    paidAt: order.paid_at ? new Date(order.paid_at).toISOString() : null,
    startedAt: order.started_at ? new Date(order.started_at).toISOString() : null,
    readyAt: order.ready_at ? new Date(order.ready_at).toISOString() : null,
    servedAt: order.served_at ? new Date(order.served_at).toISOString() : null,
    cancelledAt: order.cancelled_at ? new Date(order.cancelled_at).toISOString() : null,
  };
}

export async function invoiceDoc(invoice: Row, orderId: number) {
  const order = await orderView(orderId);
  const settings = await getSettings();
  return {
    invoice: {
      id: Number(invoice.id), number: invoice.number, orderId: Number(invoice.order_id),
      orderNumber: Number(order.number), total: invoice.total, createdAt: new Date(invoice.created_at).toISOString(),
    },
    order,
    restaurant: {
      restaurantId: settings.restaurantId, restaurantName: settings.restaurantName, logoUrl: settings.logoUrl,
      currency: settings.currency, currencyCode: settings.currencyCode, vatRate: settings.vatRate,
      paymentMethods: settings.paymentMethods, demoPayments: settings.demoPayments,
      address: settings.address, phone: settings.phone, email: settings.email,
    },
  };
}
