// Expo remplace cette lecture statique au démarrage/build. Une valeur vide conserve le mode local.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
export const REMOTE_MODE = API_URL.length > 0;

/** Les codes invités et préférences d'un serveur ne doivent jamais être réutilisés sur un autre. */
export const storageKey = (name: string) => REMOTE_MODE
  ? `chakula.remote.${encodeURIComponent(API_URL)}.${name}`
  : `chakula.${name}`;

// SecureStore n'accepte que lettres, chiffres, points, tirets et underscores.
export const SESSION_KEY = `chakula.session.${Array.from(API_URL).map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')}`;
