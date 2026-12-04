export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function fail(status: number, message: string): never {
  throw new HttpError(status, message);
}

export function text(value: unknown, max = 200, required?: string): string | null {
  if (value !== undefined && value !== null && typeof value !== 'string') {
    fail(400, 'Texte invalide.');
  }
  const result = typeof value === 'string' ? value.trim() : '';
  if (!result) {
    if (required) fail(400, required);
    return null;
  }
  if (result.length > max) fail(400, `Texte trop long (${max} caractères maximum).`);
  return result;
}

export function toId(value: string | null | undefined): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) fail(400, 'Identifiant invalide.');
  return id;
}

export function json(data: unknown, status = 200, origin = '*'): Response {
  return Response.json(data, { status, headers: corsHeaders(origin) });
}

export function noContent(origin = '*'): Response {
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

export function corsHeaders(origin = '*'): Headers {
  const headers = new Headers();
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Authorization,Content-Type');
  headers.set('Access-Control-Max-Age', '86400');
  headers.set('Vary', 'Origin');
  return headers;
}

export function cleanOrigin(request: Request): string {
  const configured = process.env.APP_ORIGIN?.trim() || '*';
  if (configured === '*') return '*';
  const incoming = request.headers.get('origin');
  return incoming === configured ? configured : configured;
}

export function asIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return new Date(String(value)).toISOString();
}

export function dayStart(date = new Date(), offset = 0): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() + offset);
  return result;
}
