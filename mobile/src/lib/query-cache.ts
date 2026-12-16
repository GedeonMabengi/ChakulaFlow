/** Cache partagé : un seul appel en vol par lecture, résultats périmés ignorés après invalidation. */
export type QueryState<T> = { data: T | null; error: string | null; loading: boolean; refreshing: boolean };

export class QueryResource<T> {
  private state: QueryState<T> = { data: null, error: null, loading: true, refreshing: false };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending: Promise<void> | null = null;
  private revision = 0;
  private active = true;
  private rerun = false;

  constructor(private read: () => Promise<T>, private intervalMs = 5000) {}

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1 && this.active) void this.refresh();
    return () => { this.listeners.delete(listener); if (!this.listeners.size) this.stopTimer(); };
  };

  private update(next: QueryState<T>) { this.state = next; this.listeners.forEach((fn) => fn()); }
  private stopTimer() { if (this.timer !== null) clearTimeout(this.timer); this.timer = null; }

  setActive(active: boolean) {
    if (this.active === active) return;
    this.active = active;
    this.stopTimer();
    if (active && this.listeners.size) void this.refresh();
  }

  invalidate(clear = false) {
    this.revision++;
    this.stopTimer();
    if (clear) this.update({ data: null, error: null, loading: true, refreshing: false });
    if (this.pending) this.rerun = true;
    else if (this.active && this.listeners.size) void this.refresh();
  }

  refresh = (): Promise<void> => {
    if (this.pending) return this.pending;
    this.stopTimer();
    const revision = this.revision;
    this.update({ ...this.state, loading: this.state.data === null, refreshing: this.state.data !== null });
    // Le microtask permet de poser `pending` même si read lève immédiatement une erreur.
    this.pending = Promise.resolve().then(this.read).then((data) => {
      if (revision === this.revision) this.update({ data, error: null, loading: false, refreshing: false });
    }, (error: unknown) => {
      if (revision === this.revision) this.update({ ...this.state, error: error instanceof Error ? error.message : 'Erreur de chargement.', loading: false, refreshing: false });
    }).finally(() => {
      this.pending = null;
      if (!this.active || !this.listeners.size) return;
      if (this.rerun) { this.rerun = false; void this.refresh(); }
      else this.timer = setTimeout(() => { this.timer = null; void this.refresh(); }, this.intervalMs);
    });
    return this.pending;
  };
}

export class QueryCache {
  private resources = new Map<string, QueryResource<unknown>>();
  private active = true;

  get<T>(key: string, read: () => Promise<T>): QueryResource<T> {
    let resource = this.resources.get(key);
    if (!resource) {
      resource = new QueryResource(read);
      resource.setActive(this.active);
      this.resources.set(key, resource);
    }
    return resource as QueryResource<T>;
  }

  invalidate() { this.resources.forEach((r) => r.invalidate()); }
  clearSession() {
    this.resources.forEach((resource, key) => {
      if (key.startsWith('session:')) {
        resource.setActive(false);
        resource.invalidate(true);
        this.resources.delete(key);
      }
    });
  }
  setActive(active: boolean) { this.active = active; this.resources.forEach((r) => r.setActive(active)); }
}
