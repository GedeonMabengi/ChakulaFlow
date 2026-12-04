import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { QueryResultRow } from '@neondatabase/serverless';
import { one, query } from './db';
import { fail } from './http';

export type Role = 'client' | 'waiter' | 'kitchen' | 'admin';
export type AuthUser = QueryResultRow & {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  active: boolean;
  created_at: string;
};

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function checkPassword(password: string, stored: string): boolean {
  const [salt, encoded] = String(stored).split(':');
  if (!salt || !encoded) return false;
  const expected = Buffer.from(encoded, 'hex');
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function publicUser(user: AuthUser) {
  return {
    id: Number(user.id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    active: user.active,
    createdAt: new Date(user.created_at).toISOString(),
  };
}

export async function authenticate(request: Request): Promise<AuthUser | null> {
  const token = /^Bearer\s+([a-f0-9]{64})$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return null;
  return one<AuthUser>(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.active, u.created_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > NOW() AND u.active = TRUE`,
    [token],
  );
}

export function requireRole(user: AuthUser | null, ...roles: Role[]): AuthUser {
  if (!user) fail(401, 'Connectez-vous pour continuer.');
  if (roles.length && !roles.includes(user.role)) fail(403, 'Accès refusé.');
  return user;
}

export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString('hex');
  const days = Math.min(90, Math.max(1, Number(process.env.SESSION_TTL_DAYS) || 30));
  await query(
    `INSERT INTO sessions (token, user_id, expires_at)
     VALUES ($1, $2, NOW() + ($3 || ' days')::interval)`,
    [token, userId, String(days)],
  );
  return token;
}

export function normEmail(value: string | null): string | null {
  return value?.trim().toLowerCase() || null;
}

export function normPhone(value: string | null): string | null {
  return value?.replace(/[\s.()-]/g, '') || null;
}
