// Mémoire locale du client (invité ou connecté) : commandes passées sur cet appareil, dernière table.
import { local } from '@/lib/storage';
import { storageKey } from '@/lib/config';
import type { Order } from '@/lib/types';

export type GuestOrder = { code: string; number: number; createdAt: string };

const KEY = storageKey('guestOrders');
/** Dernière table utilisée (numéro), aussi posée par le deep link du QR de table. */
export const LAST_TABLE = storageKey('lastTable');

/** Plus récentes d'abord. */
export const listGuestOrders = () => local.get<GuestOrder[]>(KEY, []);

export async function rememberOrder(o: Pick<Order, 'code' | 'number' | 'createdAt'>) {
  const rest = (await listGuestOrders()).filter((g) => g.code !== o.code);
  await local.set(KEY, [{ code: o.code, number: o.number, createdAt: o.createdAt }, ...rest].slice(0, 20));
}
