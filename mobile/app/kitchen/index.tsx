// Dashboard cuisine : tablette en paysage, lisible à distance. Aucune info client ni paiement.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { api, useKitchenOrders, useKitchenStats } from '@/lib/data';
import { minutesSince, statusShort, time } from '@/lib/format';
import { useAuth } from '@/lib/session';
import { local } from '@/lib/storage';
import type { KitchenOrder } from '@/lib/types';
import { alertError, Button, Card, Chips, ErrorView, IconButton, Pill, Row, Screen, Stat, T, useToast } from '@/ui';
import { color, font, space, statusTone } from '@/theme';
import { NotificationsBell, useNow } from '@/components/Staff';
import { ResetSeedButton } from '@/components/ResetSeedButton';
import { notify } from '@/components/staff/feedback';
import { ElapsedBadge, elapsedTone, KitchenNote } from '@/components/staff/kitchenTime';

type Col = KitchenOrder['status'];
const COLS: Col[] = ['received', 'preparing', 'ready'];
const EMPTY: Record<Col, string> = {
  received: 'Aucune nouvelle commande.',
  preparing: 'Rien en préparation.',
  ready: 'Aucune commande prête.',
};
const WIDE = 900;
const SOUND_KEY = 'chakula.kitchen.sound';
const BELL = require('../../assets/sounds/bell.wav');

export default function KitchenDashboard() {
  const { logout } = useAuth();
  const toast = useToast();
  const now = useNow(15000);
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const [tab, setTab] = useState<Col>('received');
  const [busy, setBusy] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const q = useKitchenOrders();
  const stats = useKitchenStats();
  const player = useAudioPlayer(BELL);

  // Son audible même en mode silencieux (iOS) ; non pris en charge partout (web) -> ignoré.
  useEffect(() => {
    try { setAudioModeAsync({ playsInSilentMode: true }).catch(() => {}); } catch {}
    local.get(SOUND_KEY, true).then(setSoundOn);
  }, []);

  const ring = () => {
    try {
      Promise.resolve(player.seekTo(0)).then(() => player.play()).catch(() => {});
    } catch {}
  };

  const groups = useMemo(() => {
    const g: Record<Col, KitchenOrder[]> = { received: [], preparing: [], ready: [] };
    for (const o of q.data ?? []) g[o.status]?.push(o);
    g.ready.sort((a, b) => (b.readyAt ?? '').localeCompare(a.readyAt ?? ''));
    return g;
  }, [q.data]);

  // Nouvelles commandes : ids « received » absents du rendu précédent (rien au premier rendu).
  const seen = useRef<Set<number> | null>(null);
  useEffect(() => {
    if (!q.data) return;
    const prev = seen.current;
    seen.current = new Set(groups.received.map((o) => o.id));
    if (!prev) return;
    const fresh = groups.received.filter((o) => !prev.has(o.id));
    if (!fresh.length) return;
    const f = fresh[0];
    toast(fresh.length > 1 ? `${fresh.length} nouvelles commandes` : `Nouvelle commande #${f.number} — Table ${f.tableNumber}`, 'info');
    notify('warning');
    if (soundOn) ring();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    local.set(SOUND_KEY, next).catch(() => {});
    if (next) ring();
  };

  const signOut = async () => {
    await logout();
    router.replace('/staff/login');
  };

  const advance = async (o: KitchenOrder) => {
    setBusy(o.id);
    try {
      if (o.status === 'received') await api.startOrder(o.id);
      else {
        await api.readyOrder(o.id);
        toast(`Commande #${o.number} prête — serveur prévenu`);
      }
      notify('success');
    } catch (e) {
      notify('error');
      alertError(e);
    } finally {
      setBusy(null);
    }
  };

  const header = (
    <View style={st.header}>
      <T style={st.brand}>Cuisine</T>
      <View style={{ flex: 1 }} />
      <T style={st.clock}>{time(new Date(now).toISOString())}</T>
      <IconButton
        icon={soundOn ? 'volume-2' : 'volume-x'}
        label={soundOn ? 'Couper le son' : 'Activer le son'}
        onPress={toggleSound}
      />
      <NotificationsBell onOpenOrder={(id) => router.push(`/kitchen/${id}`)} />
      <IconButton icon="log-out" label="Se déconnecter" onPress={signOut} />
    </View>
  );

  if (q.error) return <Screen>{header}<ErrorView message={q.error} /></Screen>;

  const avg = stats.data?.avgPrepMinutes;

  const column = (c: Col) => (
    <View key={c} style={wide ? { flex: 1 } : undefined}>
      {wide ? (
        <T variant="label" color={statusTone[c].fg} style={{ marginBottom: space.md }}>
          {statusShort[c]} · {groups[c].length}
        </T>
      ) : null}
      {groups[c].length === 0 ? (
        <Card tone="alt"><T variant="small" align="center">{EMPTY[c]}</T></Card>
      ) : (
        <View style={{ gap: space.md }}>
          {groups[c].map((o) => (
            <OrderCard key={o.id} order={o} now={now} busy={busy === o.id} onAdvance={() => advance(o)} />
          ))}
        </View>
      )}
    </View>
  );

  return (
    <Screen wide>
      {header}
      <Row wrap gap={space.md} style={{ alignItems: 'stretch', marginBottom: space.xl }}>
        {COLS.map((c) => <Stat key={c} label={statusShort[c]} value={groups[c].length} tone={statusTone[c].fg} />)}
        <Stat label="Temps moyen de préparation" value={avg == null ? '—' : `${avg} min`} icon="clock" />
      </Row>
      {wide ? (
        <Row gap={space.lg} style={{ alignItems: 'flex-start' }}>{COLS.map(column)}</Row>
      ) : (
        <>
          <Chips
            options={COLS.map((k) => ({ key: k, label: statusShort[k], count: groups[k].length }))}
            value={tab}
            onChange={setTab}
            style={{ marginBottom: space.lg }}
          />
          {column(tab)}
        </>
      )}
      <View style={{ alignItems: 'center', marginTop: space.xxxl }}><ResetSeedButton /></View>
    </Screen>
  );
}

function OrderCard({ order, now, busy, onAdvance }: {
  order: KitchenOrder; now: number; busy: boolean; onAdvance: () => void;
}) {
  const mins = minutesSince(order.paidAt, now);
  const late = order.status !== 'ready' && elapsedTone(mins).late;
  return (
    <Card
      onPress={() => router.push(`/kitchen/${order.id}`)}
      style={late ? { borderColor: color.danger, borderWidth: 1.5 } : undefined}
    >
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <T style={st.number}>#{order.number}</T>
        <T style={st.table}>TABLE {order.tableNumber}</T>
      </Row>
      <Row wrap gap={space.sm} style={{ justifyContent: 'space-between', marginTop: space.xs }}>
        <T variant="small">Depuis {time(order.paidAt)}</T>
        {order.status === 'ready' ? (
          <Pill label={`Prête à ${time(order.readyAt ?? order.paidAt)}`} icon="check" fg={color.success} bg={color.successSoft} />
        ) : (
          <ElapsedBadge minutes={mins} />
        )}
      </Row>

      <View style={{ marginTop: space.lg, gap: space.sm }}>
        {order.items.map((it) => (
          <View key={it.id}>
            <Row gap={space.sm} style={{ alignItems: 'baseline' }}>
              <T style={st.qty}>{it.quantity} ×</T>
              <T style={[st.item, { flex: 1 }]}>{it.name}</T>
            </Row>
            {it.issue ? (
              <Row gap={6} style={{ marginTop: 2 }}>
                <Feather name="alert-triangle" size={13} color={color.danger} />
                <T variant="caption" color={color.danger}>{it.issue}</T>
              </Row>
            ) : null}
          </View>
        ))}
      </View>

      {order.note ? <KitchenNote note={order.note} /> : null}

      {order.status === 'received' ? (
        <Button title="Commencer" icon="play" size="lg" loading={busy} onPress={onAdvance} style={{ marginTop: space.lg }} />
      ) : order.status === 'preparing' ? (
        <Button title="Commande prête" icon="check" variant="accent" size="lg" loading={busy} onPress={onAdvance} style={{ marginTop: space.lg }} />
      ) : (
        <T variant="caption" style={{ marginTop: space.lg }}>En attente du serveur</T>
      )}
    </Card>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.lg, paddingBottom: space.xl },
  brand: { fontFamily: font.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.5, color: color.ink },
  clock: { fontFamily: font.semibold, fontSize: 22, color: color.ink, fontVariant: ['tabular-nums'], marginRight: space.sm },
  number: { fontFamily: font.display, fontSize: 40, lineHeight: 46, letterSpacing: -1, color: color.ink, fontVariant: ['tabular-nums'] },
  table: { fontFamily: font.semibold, fontSize: 22, lineHeight: 46, letterSpacing: 1.5, color: color.ink },
  qty: { fontFamily: font.display, fontSize: 22, lineHeight: 28, color: color.ink, minWidth: 40, fontVariant: ['tabular-nums'] },
  item: { fontFamily: font.semibold, fontSize: 20, lineHeight: 28, color: color.ink },
});
