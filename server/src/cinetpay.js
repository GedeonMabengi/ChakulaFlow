// CinetPay : on ne fait JAMAIS confiance au client ; seul /v2/payment/check fait foi.
import { one } from './db.js';
import { cinetpayConfigured, confirmPayment, fail, failPayment, getSettings, orderRow, publicUrl } from './engine.js';

const API = 'https://api-checkout.cinetpay.com/v2/payment';

async function call(path, body) {
  const res = await fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apikey: process.env.CINETPAY_APIKEY, site_id: process.env.CINETPAY_SITE_ID, ...body }),
    signal: AbortSignal.timeout(15000),
  });
  return res.json().catch(() => ({}));
}

const toProviderAmount = (cents) => Math.ceil(cents / 100);

/** Initialise le guichet CinetPay ; retourne l'URL de paiement. */
export async function initCheckout(paymentId, method) {
  const p = one(`SELECT * FROM payments WHERE id = ?`, paymentId);
  const o = orderRow(p.order_id);
  const s = getSettings();
  let r;
  try {
    r = await call('', {
      transaction_id: p.reference,
      amount: toProviderAmount(o.total),
      currency: s.currencyCode,
      description: `Commande ${o.number} ${s.restaurantName}`.replace(/[^\p{L}\p{N} ]/gu, ''),
      notify_url: `${publicUrl()}/payments/cinetpay/notify`,
      return_url: `${publicUrl()}/payments/cinetpay/return`,
      channels: method === 'card' ? 'CREDIT_CARD' : 'MOBILE_MONEY',
      lang: 'fr',
      // ponytail: champs client requis par CinetPay pour la carte, remplis avec des valeurs par défaut ; collecter l'adresse réelle si la carte est utilisée en prod
      customer_name: o.customer_name || 'Client',
      customer_surname: o.customer_name || 'Client',
      customer_phone_number: o.customer_phone || '',
      customer_email: s.email,
      customer_address: s.address,
      customer_city: 'Kinshasa',
      customer_country: 'CD',
      customer_state: 'CD',
      customer_zip_code: '00000',
    });
  } catch {
    r = null;
  }
  if (r?.code !== '201' || !r.data?.payment_url) {
    failPayment(paymentId, 'failed');
    fail(502, 'Le service de paiement est indisponible. Réessayez dans un instant.');
  }
  return r.data.payment_url;
}

/** Revérifie un paiement chez CinetPay et applique le résultat. Silencieux en cas d'erreur réseau. */
export async function verifyPayment(paymentId) {
  const p = one(`SELECT * FROM payments WHERE id = ?`, paymentId);
  if (!p || p.provider !== 'cinetpay' || p.status === 'success' || !cinetpayConfigured()) return;
  let r;
  try {
    r = await call('/check', { transaction_id: p.reference });
  } catch {
    return;
  }
  const status = r?.data?.status;
  const fresh = one(`SELECT status FROM payments WHERE id = ?`, p.id); // a pu changer pendant l'appel
  if (status === 'ACCEPTED') {
    if (Number(r.data.amount) >= toProviderAmount(orderRow(p.order_id).total)) confirmPayment(p.id);
    else if (fresh.status === 'pending') failPayment(p.id, 'failed'); // montant falsifié
  } else if ((status === 'REFUSED' || status === 'CANCELED') && fresh.status === 'pending') {
    failPayment(p.id, 'failed');
  }
}

export const verifyByReference = async (ref) => {
  const p = typeof ref === 'string' ? one(`SELECT id FROM payments WHERE reference = ?`, ref) : null;
  if (p) await verifyPayment(p.id);
};
