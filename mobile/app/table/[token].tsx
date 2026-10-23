// Deep link du QR de table (chakulaflow://table/<token>) : mémorise la table puis ouvre le menu.
import React, { useEffect, useState } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { LAST_TABLE } from '@/components/client/guestOrders';
import { api } from '@/lib/data';
import { local } from '@/lib/storage';
import { Button, Empty, Loading, Screen, useToast } from '@/ui';

export default function TableLink() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const toast = useToast();
  const [state, setState] = useState<'loading' | 'done' | 'invalid'>('loading');

  useEffect(() => {
    let alive = true;
    api.tableByQr(token)
      .then(async (t) => {
        await local.set(LAST_TABLE, t.number).catch(() => {});
        if (!alive) return;
        toast(`Table ${t.number} détectée`);
        setState('done');
      })
      .catch(() => { if (alive) setState('invalid'); });
    return () => { alive = false; };
  }, [token, toast]);

  if (state === 'done') return <Redirect href="/" />;

  return (
    <Screen scroll={false}>
      {state === 'loading' ? <Loading label="Recherche de votre table…" /> : (
        <Empty
          icon="map-pin"
          title="QR de table inconnu"
          message="Ce QR ne correspond à aucune table active. Vous pourrez préciser votre table au moment de commander."
          action={<Button title="Voir le menu" full={false} onPress={() => router.replace('/')} />}
        />
      )}
    </Screen>
  );
}
