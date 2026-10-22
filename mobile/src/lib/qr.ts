// Deux QR, deux rôles : table = « je suis ici », commande = « voici ma commande ».

export const tableQrPayload = (token: string) => `chakulaflow://table/${token}`;
export const orderQrPayload = (code: string, restaurantId: string) =>
  `chakulaflow://order/${code}?r=${encodeURIComponent(restaurantId)}`;

export type ParsedQr =
  | { kind: 'table'; token: string }
  | { kind: 'order'; code: string; restaurantId: string | null };

export function parseQr(payload: string): ParsedQr | null {
  const m = /^chakulaflow:\/\/(table|order)\/([A-Za-z0-9_-]+)(?:\?r=([^&]+))?$/.exec(payload.trim());
  if (!m) return null;
  return m[1] === 'table'
    ? { kind: 'table', token: m[2] }
    : { kind: 'order', code: m[2], restaurantId: m[3] ? decodeURIComponent(m[3]) : null };
}
