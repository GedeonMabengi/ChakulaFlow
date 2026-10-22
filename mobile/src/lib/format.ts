import type { OrderStatus, PaymentMethod, PaymentStatus, Role, TableState } from './types';

/** 3304 -> « 33,04 $ » ; 2800 -> « 28 $ » */
export function money(cents: number, currency = '$'): string {
  const v = cents / 100;
  const s = v.toLocaleString('fr-FR', {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${s.replace(/ | /g, ' ')} ${currency}`;
}

/** « 26 août 2026 » */
export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** « 18:32 » */
export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** « 26/08/2026 » */
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR');

export const minutesSince = (iso: string, now = Date.now()) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));

/** « à l'instant », « il y a 3 min », « il y a 1 h 05 » */
export function ago(iso: string, now = Date.now()): string {
  const m = minutesSince(iso, now);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  return `il y a ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

export const orderNo = (n: number) => `#${n}`;
export const tableNo = (n: number) => `Table ${String(n).padStart(2, '0')}`;

export const statusLabel: Record<OrderStatus, string> = {
  pending_payment: 'En attente de paiement',
  received: 'Commande reçue',
  preparing: 'En préparation',
  ready: 'Prête',
  served: 'Servie',
  cancelled: 'Annulée',
};

/** Libellés courts pour filtres staff (« Nouvelles » = reçues). */
export const statusShort: Record<OrderStatus, string> = {
  pending_payment: 'Non payées',
  received: 'Nouvelles',
  preparing: 'En préparation',
  ready: 'Prêtes',
  served: 'Servies',
  cancelled: 'Annulées',
};

export const methodLabel: Record<PaymentMethod, string> = {
  mobile_money: 'Mobile Money',
  card: 'Carte',
  cash: 'Espèces',
  other: 'Autre',
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  pending: 'En attente',
  success: 'Réussi',
  failed: 'Échoué',
  cancelled: 'Annulé',
  refunded: 'Remboursé',
};

export const roleLabel: Record<Role, string> = {
  client: 'Client',
  waiter: 'Serveur',
  kitchen: 'Cuisine',
  admin: 'Admin',
};

export const tableStateLabel: Record<TableState, string> = {
  free: 'Libre',
  occupied: 'Occupée',
  ordering: 'Commande en cours',
  ready: 'Commande prête',
};

/** Pour saisir un montant : « 30 » / « 30,5 » -> 3050 centimes (NaN si invalide). */
export const parseMoney = (s: string) => Math.round(parseFloat(s.replace(',', '.')) * 100);
