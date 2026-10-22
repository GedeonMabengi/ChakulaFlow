import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { one, run } from './db.js';
import { fail, now } from './engine.js';

export function hashPassword(pw) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(pw, salt, 64).toString('hex')}`;
}

export function checkPassword(pw, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, 'hex');
  const b = scryptSync(pw, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  run(`INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)`, token, userId, now());
  return token;
}

export const normEmail = (e) => (e ? e.trim().toLowerCase() : null);
export const normPhone = (p) => (p ? p.replace(/[\s.()-]/g, '') : null);

/** Pose req.user (ou null) depuis `Authorization: Bearer <token>`. */
// ponytail: sessions sans expiration, ajouter un TTL sur created_at si besoin
export function authenticate(req, _res, next) {
  const m = /^Bearer\s+([a-f0-9]{64})$/i.exec(req.get('authorization') ?? '');
  req.token = m?.[1] ?? null;
  req.user = req.token
    ? (one(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND u.active = 1`, req.token) ?? null)
    : null;
  next();
}

/** Exige une session ; `roles` vides = n'importe quel utilisateur connecté. */
export const need = (...roles) => (req, _res, next) => {
  if (!req.user) fail(401, 'Connectez-vous pour continuer.');
  if (roles.length && !roles.includes(req.user.role)) fail(403, 'Accès refusé.');
  next();
};
