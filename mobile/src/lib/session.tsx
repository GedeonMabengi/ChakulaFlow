// Contexte global : session utilisateur, réglages publics du restaurant, panier discret.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setApiToken } from './api';
import { secure } from './storage';
import type { MenuItem, PublicSettings, Role, User } from './types';

// ── Session ───────────────────────────────────────────────

type Auth = {
  user: User | null;
  ready: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (b: { name: string; phone?: string; email?: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
};

const AuthCtx = createContext<Auth | null>(null);
const TOKEN_KEY = 'chakula.token';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const t = await secure.get(TOKEN_KEY).catch(() => null);
      if (t) {
        setApiToken(t);
        try { setUser(await api.me()); } catch { setApiToken(null); await secure.del(TOKEN_KEY).catch(() => {}); }
      }
      setReady(true);
    })();
  }, []);

  const start = useCallback(async ({ token, user: u }: { token: string; user: User }) => {
    setApiToken(token);
    await secure.set(TOKEN_KEY, token);
    setUser(u);
    return u;
  }, []);

  const value = useMemo<Auth>(() => ({
    user,
    ready,
    login: async (identifier, password) => start(await api.login(identifier, password)),
    register: async (b) => start(await api.register(b)),
    logout: async () => {
      await api.logout().catch(() => {});
      setApiToken(null);
      await secure.del(TOKEN_KEY).catch(() => {});
      setUser(null);
    },
  }), [user, ready, start]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth hors AuthProvider');
  return v;
}

/** Route d'accueil selon le rôle. */
export const homeFor = (role: Role) =>
  role === 'admin' ? '/admin' : role === 'waiter' ? '/waiter' : role === 'kitchen' ? '/kitchen' : '/';

// ── Restaurant (réglages publics) ─────────────────────────

const FALLBACK: PublicSettings = {
  restaurantId: 'chakula-main', restaurantName: 'Chakula', logoUrl: null, currency: '$', currencyCode: 'USD',
  vatRate: 0.18, paymentMethods: { mobile_money: true, card: true, cash: true, other: true }, demoPayments: true,
};

const RestaurantCtx = createContext<{ settings: PublicSettings; reload: () => void }>({ settings: FALLBACK, reload: () => {} });

export function RestaurantProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<PublicSettings>(FALLBACK);
  const reload = useCallback(() => { api.publicSettings().then(setSettings).catch(() => {}); }, []);
  useEffect(reload, [reload]);
  return <RestaurantCtx.Provider value={{ settings, reload }}>{children}</RestaurantCtx.Provider>;
}

export const useRestaurant = () => useContext(RestaurantCtx);

// ── Panier discret ────────────────────────────────────────
// Partagé par le menu client et la commande assistée serveur (deux instances : `scope`).

export type CartEntry = { item: MenuItem; quantity: number };

export type Cart = {
  entries: CartEntry[];
  count: number;
  subtotal: number;
  quantityOf: (itemId: number) => number;
  /** Ajoute `quantity` à la ligne existante. */
  add: (item: MenuItem, quantity: number) => void;
  /** Fixe la quantité ; 0 supprime la ligne. */
  set: (item: MenuItem, quantity: number) => void;
  remove: (itemId: number) => void;
  clear: () => void;
  lines: () => { itemId: number; quantity: number }[];
};

export const unitPrice = (item: MenuItem) => item.promoPrice ?? item.price;

export function useCartState(): Cart {
  const [map, setMap] = useState<Record<number, CartEntry>>({});
  return useMemo(() => {
    const entries = Object.values(map);
    const setQ = (item: MenuItem, q: number) =>
      setMap((m) => {
        const next = { ...m };
        if (q <= 0) delete next[item.id];
        else next[item.id] = { item, quantity: Math.min(q, 99) };
        return next;
      });
    return {
      entries,
      count: entries.reduce((n, e) => n + e.quantity, 0),
      subtotal: entries.reduce((n, e) => n + e.quantity * unitPrice(e.item), 0),
      quantityOf: (id) => map[id]?.quantity ?? 0,
      add: (item, q) => setQ(item, (map[item.id]?.quantity ?? 0) + q),
      set: setQ,
      remove: (id) => setMap((m) => { const n = { ...m }; delete n[id]; return n; }),
      clear: () => setMap({}),
      lines: () => entries.map((e) => ({ itemId: e.item.id, quantity: e.quantity })),
    };
  }, [map]);
}

const CartCtx = createContext<Cart | null>(null);

/** Panier du client (persistant pendant la navigation menu -> confirmation -> paiement). */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const cart = useCartState();
  return <CartCtx.Provider value={cart}>{children}</CartCtx.Provider>;
}

export function useCart() {
  const v = useContext(CartCtx);
  if (!v) throw new Error('useCart hors CartProvider');
  return v;
}

/** TVA arrondie au centime, identique au serveur. */
export const totals = (subtotal: number, vatRate: number) => {
  const vat = Math.round(subtotal * vatRate);
  return { subtotal, vat, total: subtotal + vat };
};
