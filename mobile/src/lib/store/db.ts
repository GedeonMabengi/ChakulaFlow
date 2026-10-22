// Store unique partagé par les 4 rôles, persisté sur l'appareil. Les écrans passent par `@/lib/data`, jamais ici.
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { buildSeed } from '../mock/seed';
import { DB, Draft } from './schema';

/** Incrémenter quand la forme de DB change : l'ancienne base est remplacée par un seed neuf. */
const VERSION = 1;

export const useDb = create<DB>()(
  persist(() => buildSeed(), {
    name: 'chakula.db',
    version: VERSION,
    storage: createJSONStorage(() => AsyncStorage),
    migrate: () => buildSeed(),
  }),
);

/** Transaction : `fn` travaille sur un brouillon ; s'il lève une erreur, rien n'est écrit. */
export function tx<T>(fn: (d: Draft) => T): T {
  const d = new Draft(useDb.getState());
  const result = fn(d);
  useDb.setState(d.next, true);
  return result;
}

/** Remet la base de démo à zéro en conservant la session si le compte existe toujours. */
export function resetDb() {
  const keep = useDb.getState().sessionUserId;
  const fresh = buildSeed();
  useDb.setState({ ...fresh, sessionUserId: fresh.users.some((u) => u.id === keep) ? keep : null }, true);
}

export function useHydrated() {
  const [done, setDone] = useState(useDb.persist.hasHydrated());
  useEffect(() => {
    const off = useDb.persist.onFinishHydration(() => setDone(true));
    setDone(useDb.persist.hasHydrated());
    return off;
  }, []);
  return done;
}
