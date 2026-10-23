// Aides partagées des écrans serveur.
import { minutesSince } from '@/lib/format';
import type { Order } from '@/lib/types';

/** Un changement de table reste signalé pendant ce délai (min). */
const TABLE_CHANGE_WINDOW = 15;

/** « Table 10 → 15 » si la table a changé il y a moins de 15 min, sinon null. */
export function recentTableChange(o: Order, now: number): string | null {
  const ev = [...o.events].reverse().find((e) => e.type === 'table_changed');
  if (!ev || minutesSince(ev.at, now) >= TABLE_CHANGE_WINDOW) return null;
  return ev.label.replace(/→\s*Table\s*/i, '→ ');
}
