import type { User } from './types';

type Identity = { token: string; user: User };
type State = { user: User | null; ready: boolean; epoch: number; error: string | null };

/** Les générations et écritures sérialisées empêchent un ancien login/restore de rétablir une session quittée. */
export class AuthSession {
  private state: State = { user: null, ready: false, epoch: 0, error: null };
  private token: string | null = null;
  private generation = 0;
  private listeners = new Set<() => void>();
  private startup: Promise<void> | null = null;
  private refreshing: Promise<void> | null = null;
  private writes: Promise<void> = Promise.resolve();

  constructor(private deps: {
    read: () => Promise<string | null>;
    write: (token: string | null) => Promise<unknown>;
    setToken: (token: string | null) => void;
    me: () => Promise<User>;
    clearCache: () => void;
  }) {}

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private update(patch: Partial<State>) { this.state = { ...this.state, ...patch }; this.listeners.forEach((fn) => fn()); }
  private save(token: string | null) {
    const write = this.writes.catch(() => {}).then(() => this.deps.write(token)).then(() => {});
    this.writes = write;
    return write;
  }
  private identity(token: string | null, user: User | null) {
    this.token = token;
    this.deps.setToken(token);
    this.deps.clearCache();
    this.update({ user, ready: true, error: null, epoch: this.state.epoch + 1 });
  }

  restore = (): Promise<void> => {
    if (this.startup) return this.startup;
    const generation = this.generation;
    this.startup = (async () => {
      try {
        const token = await this.deps.read();
        if (generation !== this.generation) return;
        if (!token) { this.update({ ready: true }); return; }
        this.token = token;
        this.deps.setToken(token);
        const user = await this.deps.me();
        if (generation === this.generation) this.identity(token, user);
      } catch (error) {
        if (generation !== this.generation) return;
        if (this.denied(error)) await this.clear();
        else this.update({ ready: true, error: error instanceof Error ? error.message : 'Session indisponible.' });
      }
    })();
    return this.startup;
  };

  async login(request: () => Promise<Identity>): Promise<Identity> {
    const generation = ++this.generation;
    const result = await request();
    if (generation !== this.generation) throw new Error('La session a changé. Reconnectez-vous.');
    await this.save(result.token);
    if (generation !== this.generation) throw new Error('La session a changé. Reconnectez-vous.');
    this.identity(result.token, result.user);
    return result;
  }

  clear = async (): Promise<void> => {
    this.generation++;
    this.identity(null, null);
    await this.save(null);
  };

  unauthorized = (sentToken: string) => {
    if (sentToken === this.token) void this.clear().catch(() => {});
  };

  refresh = (): Promise<void> => {
    if (!this.token || this.refreshing) return this.refreshing ?? Promise.resolve();
    const generation = this.generation;
    this.refreshing = this.deps.me().then((user) => {
      if (generation === this.generation) this.update({ user, ready: true, error: null });
    }, async (error: unknown) => {
      if (generation !== this.generation) return;
      if (this.denied(error)) await this.clear();
      else this.update({ error: error instanceof Error ? error.message : 'Session indisponible.' });
    }).finally(() => { this.refreshing = null; });
    return this.refreshing;
  };

  private denied(error: unknown) {
    return !!error && typeof error === 'object' && 'status' in error && (error.status === 401 || error.status === 403);
  }
}
