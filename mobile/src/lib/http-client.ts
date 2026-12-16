export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Query = Record<string, string | number | boolean | undefined | null>;

/** Transport indépendant de React/Expo pour tester les erreurs réseau et les changements de session. */
export function createHttpClient(options: {
  url: string;
  getToken: () => string | null;
  unauthorized: (token: string) => void;
  fetch?: typeof fetch;
  timeoutMs?: number;
}) {
  return async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
    if (! /^https?:\/\//i.test(options.url)) throw new ApiError(0, 'Adresse du serveur invalide. Configurez EXPO_PUBLIC_API_URL.');
    const params = Object.entries(query ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
    const sentToken = options.getToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20000);
    try {
      let res: Response;
      try {
        res = await (options.fetch ?? fetch)(`${options.url}${path}${params ? `?${params}` : ''}`, {
          method, signal: controller.signal,
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(sentToken ? { Authorization: `Bearer ${sentToken}` } : {}) },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch {
        throw new ApiError(0, controller.signal.aborted ? 'Le serveur met trop de temps à répondre. Réessayez.' : 'Connexion au serveur impossible. Vérifiez votre réseau.');
      }
      if (res.status === 401 && sentToken && !['/auth/login', '/auth/register'].includes(path)) options.unauthorized(sentToken);
      if (res.status === 204) return null as T;
      let data: unknown;
      try { data = await res.json(); } catch {
        throw new ApiError(res.ok ? 502 : res.status, 'Réponse du serveur invalide. Réessayez.');
      }
      if (!res.ok) {
        const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' ? data.error : 'Une erreur est survenue.';
        throw new ApiError(res.status, message);
      }
      if (data === null) throw new ApiError(502, 'Réponse du serveur invalide. Réessayez.');
      return data as T;
    } finally { clearTimeout(timer); }
  };
}
