// Session utilisateur, réglages publics du restaurant, panier discret.
// Phase locale : la session vit dans le store partagé (`@/lib/data`), persistée sur l'appareil.
import React, { createContext, useContext, useMemo, useState } from 'react';
import { api, useCurrentUser, usePublicSettings } from './data';
import type { MenuItem, PublicSettings, Role, User } from './types';

// ── Session ───────────────────────────────────────────────

type Auth = {
  user: User | null;
  /** Toujours vrai : la racine attend l'hydratation du store avant d'afficher un écran. */
  ready: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (b: { name: string; phone?: string; email?: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
};

export function useAuth(): Auth {
  const user = useCurrentUser();
  return useMemo(() => ({
    user,
    ready: true,
    login: async (identifier, password) => (await api.login(identifier, password)).user,
    register: async (b) => (await api.register(b)).user,
    logout: async () => { await api.logout(); },
  }), [user]);
}

/** Route d'accueil selon le rôle. */
export const homeFor = (role: Role) =>
  role === 'admin' ? '/admin' : role === 'waiter' ? '/waiter' : role === 'kitchen' ? '/kitchen' : '/';

// ── Restaurant (réglages publics) ─────────────────────────

/** Réglages publics, réactifs (une modification admin se voit partout). `reload` conservé pour compatibilité. */
export function useRestaurant(): { settings: PublicSettings; reload: () => void } {
  const { data } = usePublicSettings();
  return useMemo(() => ({ settings: data!, reload: () => {} }), [data]);
}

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
