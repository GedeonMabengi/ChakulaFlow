import React, { useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { ago, minutesSince, roleLabel, statusShort } from '@/lib/format';
import { useAuth } from '@/lib/session';
import { useQuery } from '@/lib/useQuery';
import type { AppNotification, Order, OrderStatus } from '@/lib/types';
import {
  alertError, Button, Card, Chips, confirmAsync, Empty, ErrorView, IconButton, IconName, Loading, Pill, Row,
  Screen, Section, Sheet, StatusPill, T, useToast,
} from '@/ui';
import { color, font, radius, space } from '@/theme';
import { NotificationsBell, useNow } from '@/components/Staff';
import { OrderSummaryLine } from '@/components/OrderParts';
import { notify } from '@/components/staff/feedback';

/** L'app n'a pas accès aux réglages admin : délai d'alerte par défaut (min). */
const LATE_MINUTES = 10;
/** Un changement de table reste signalé pendant ce délai (min). */
const TABLE_CHANGE_WINDOW = 15;
/** Historique affiché pour Servies / Annulées. */
const HISTORY_LIMIT = 30;
const WIDE = 900;

type ListKey = Exclude<OrderStatus, 'pending_payment'>;
const LIST_KEYS: ListKey[] = ['received', 'preparing', 'ready', 'served', 'cancelled'];

const stamp = (o: Order) => o.servedAt ?? o.cancelledAt ?? o.readyAt ?? o.createdAt;

/** « Table 10 → 15 » si la table a changé il y a moins de 15 min. */
function recentTableChange(o: Order, now: number): string | null {
  const ev = [...o.events].reverse().find((e) => e.type === 'table_changed');
  if (!ev || minutesSince(ev.at, now) >= TABLE_CHANGE_WINDOW) return null;
  return ev.label.replace(/→\s*Table\s*/i, '→ ');
}

export default function WaiterDashboard() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const now = useNow();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const [tab, setTab] = useState<ListKey>('received');
  const [serving, setServing] = useState<number | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);

  const q = useQuery(() => api.orders(), [], { interval: 5000 });

  const groups = useMemo(() => {
    const g: Record<ListKey, Order[]> = { received: [], preparing: [], ready: [], served: [], cancelled: [] };
    for (const o of q.data ?? []) if (o.status !== 'pending_payment') g[o.status].push(o);
    const asc = (a: string, b: string) => a.localeCompare(b);
    g.ready.sort((a, b) => asc(a.readyAt ?? a.createdAt, b.readyAt ?? b.createdAt));
    g.received.sort((a, b) => asc(a.createdAt, b.createdAt));
    g.preparing.sort((a, b) => asc(a.createdAt, b.createdAt));
    g.served.sort((a, b) => asc(stamp(b), stamp(a)));
    g.cancelled.sort((a, b) => asc(stamp(b), stamp(a)));
    return g;
  }, [q.data]);

  const onNew = (fresh: AppNotification[]) => {
    const relevant = fresh.filter((n) => n.type === 'order_ready' || n.type === 'table_changed' || n.type === 'item_issue');
    if (!relevant.length) return;
    const n = relevant[0];
    toast(relevant.length > 1 ? `${n.message} (+${relevant.length - 1})` : n.message, n.type === 'item_issue' ? 'danger' : 'info');
    notify(n.type === 'item_issue' ? 'warning' : 'success');
    q.reload();
  };

  const serve = async (o: Order) => {
    const ok = await confirmAsync(`Confirmer le service de la commande #${o.number} ?`, `Table ${o.tableNumber}`, 'Servir');
    if (!ok) return;
    setServing(o.id);
    try {
      await api.serveOrder(o.id);
      notify('success');
      toast(`Commande #${o.number} servie`);
      q.reload();
    } catch (e) {
      notify('error');
      alertError(e);
    } finally {
      setServing(null);
    }
  };

  const open = (o: Order) => router.push(`/waiter/order/${o.id}`);
  const firstName = user?.name.split(' ')[0] ?? '';

  const header = (
    <View style={st.header}>
      <View style={{ flex: 1 }}>
        <T variant="label">Service en salle</T>
        <T variant="title" numberOfLines={1}>Bonjour, {firstName}</T>
      </View>
      <NotificationsBell onOpenOrder={(id) => router.push(`/waiter/order/${id}`)} onNew={onNew} />
      <IconButton icon="user" label="Mon compte" onPress={() => setAccountOpen(true)} />
    </View>
  );

  if (q.loading && !q.data) return <Screen scroll={false}>{header}<Loading label="Chargement des commandes…" /></Screen>;
  if (q.error && !q.data) return <Screen scroll={false}>{header}<ErrorView message={q.error} onRetry={q.refresh} /></Screen>;

  const ready = groups.ready;

  const hero = (
    <View>
      <View style={{ paddingVertical: space.lg }}>
        <T variant="label">Commandes à servir</T>
        <T style={st.heroNumber} color={ready.length ? color.ink : color.muted}>{ready.length}</T>
        <T variant="small">
          {groups.received.length} nouvelle{groups.received.length > 1 ? 's' : ''} · {groups.preparing.length} en préparation
        </T>
      </View>
      <Row gap={space.md} style={{ alignItems: 'stretch', marginBottom: space.xl }}>
        <ActionTile icon="plus" label="Nouvelle commande" ink onPress={() => router.push('/waiter/new')} />
        <ActionTile icon="camera" label="Scanner une commande" onPress={() => router.push('/waiter/scan')} />
      </Row>
    </View>
  );

  const readySection = (
    <Section title={`Commandes prêtes · ${ready.length}`}>
      {ready.length === 0 ? (
        <Card tone="alt"><T variant="small" align="center">Aucune commande prête pour l'instant.</T></Card>
      ) : (
        <View style={{ gap: space.md }}>
          {ready.map((o) => (
            <ReadyCard key={o.id} order={o} now={now} busy={serving === o.id} onServe={() => serve(o)} onPress={() => open(o)} />
          ))}
        </View>
      )}
    </Section>
  );

  const shown = tab === 'served' || tab === 'cancelled' ? groups[tab].slice(0, HISTORY_LIMIT) : groups[tab];
  const listSection = (
    <Section title="Toutes les commandes">
      <Chips
        options={LIST_KEYS.map((k) => ({ key: k, label: statusShort[k], count: groups[k].length }))}
        value={tab}
        onChange={setTab}
        style={{ marginBottom: space.lg }}
      />
      {shown.length === 0 ? (
        <Empty icon="inbox" title="Aucune commande" message={`Pas de commande « ${statusShort[tab].toLowerCase()} » pour le moment.`} />
      ) : (
        <View style={{ gap: space.sm }}>
          {shown.map((o) => <OrderCard key={o.id} order={o} now={now} onPress={() => open(o)} />)}
          {(tab === 'served' || tab === 'cancelled') && groups[tab].length > HISTORY_LIMIT ? (
            <T variant="caption" align="center" style={{ marginTop: space.sm }}>{HISTORY_LIMIT} plus récentes affichées</T>
          ) : null}
        </View>
      )}
    </Section>
  );

  return (
    <Screen
      wide={wide}
      contentStyle={wide ? { maxWidth: 1240 } : undefined}
      refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.refresh} tintColor={color.ink} />}
    >
      {header}
      {wide ? (
        <Row gap={space.xxl} style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>{hero}{readySection}</View>
          <View style={{ flex: 1.2, paddingTop: space.lg }}>{listSection}</View>
        </Row>
      ) : (
        <>{hero}{readySection}{listSection}</>
      )}

      <Sheet visible={accountOpen} onClose={() => setAccountOpen(false)} title={user?.name ?? 'Mon compte'}>
        <T variant="small" style={{ marginBottom: space.xl }}>
          {user ? roleLabel[user.role] : ''}{user?.email ? ` · ${user.email}` : user?.phone ? ` · ${user.phone}` : ''}
        </T>
        <View style={{ gap: space.md }}>
          {user?.role === 'admin' ? (
            <Button
              title="Administration"
              icon="settings"
              variant="secondary"
              onPress={() => { setAccountOpen(false); router.push('/admin'); }}
            />
          ) : null}
          <Button
            title="Se déconnecter"
            icon="log-out"
            variant="danger"
            onPress={() => { setAccountOpen(false); logout(); }}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

function ActionTile({ icon, label, onPress, ink = false }: { icon: IconName; label: string; onPress: () => void; ink?: boolean }) {
  return (
    <Card tone={ink ? 'ink' : 'surface'} onPress={onPress} style={st.tile}>
      <View style={[st.tileIcon, { backgroundColor: ink ? 'rgba(247,244,239,0.12)' : color.surfaceAlt }]}>
        <Feather name={icon} size={22} color={ink ? color.onInk : color.ink} />
      </View>
      <T variant="heading" color={ink ? color.onInk : color.ink}>{label}</T>
    </Card>
  );
}

function OrderTitle({ order, size = 'md' }: { order: Order; size?: 'md' | 'lg' }) {
  return (
    <Row gap={space.sm} style={{ flex: 1 }}>
      <T variant={size === 'lg' ? 'title' : 'heading'} style={{ fontFamily: font.display, fontVariant: ['tabular-nums'] }}>#{order.number}</T>
      <T variant={size === 'lg' ? 'heading' : 'body'} color={color.inkSoft}>· Table {order.tableNumber}</T>
    </Row>
  );
}

function Flags({ order, now }: { order: Order; now: number }) {
  const change = recentTableChange(order, now);
  const issue = order.items.find((i) => i.issue);
  if (!change && !issue) return null;
  return (
    <Row wrap gap={space.sm} style={{ marginTop: space.sm }}>
      {change ? <Pill label={change} icon="map-pin" fg={color.accent} bg={color.accentSoft} size="sm" /> : null}
      {issue ? <Pill label="Problème signalé" icon="alert-triangle" fg={color.danger} bg={color.dangerSoft} size="sm" /> : null}
    </Row>
  );
}

function ReadyCard({ order, now, busy, onServe, onPress }: {
  order: Order; now: number; busy: boolean; onServe: () => void; onPress: () => void;
}) {
  const mins = minutesSince(order.readyAt ?? order.createdAt, now);
  const late = mins > LATE_MINUTES;
  return (
    <Card onPress={onPress} style={late ? { borderColor: color.danger, borderWidth: 1 } : undefined}>
      <OrderTitle order={order} size="lg" />
      <View style={{ marginTop: space.xs }}><OrderSummaryLine order={order} /></View>
      <Row gap={6} style={{ marginTop: space.sm }}>
        <Feather name={late ? 'alert-triangle' : 'clock'} size={14} color={late ? color.danger : color.success} />
        <T variant="caption" color={late ? color.danger : color.success}>
          {mins < 1 ? "Prête à l'instant" : `Prête depuis ${mins} min`}
        </T>
      </Row>
      <Flags order={order} now={now} />
      <Button title="Servir" icon="check" size="lg" loading={busy} onPress={onServe} style={{ marginTop: space.lg }} />
    </Card>
  );
}

function OrderCard({ order, now, onPress }: { order: Order; now: number; onPress: () => void }) {
  return (
    <Card onPress={onPress}>
      <Row style={{ justifyContent: 'space-between' }}>
        <OrderTitle order={order} />
        <StatusPill status={order.status} size="sm" />
      </Row>
      <View style={{ marginTop: space.xs }}><OrderSummaryLine order={order} /></View>
      <T variant="caption" style={{ marginTop: space.xs }}>
        {order.source === 'assisted' ? 'Assistée' : 'Client'} · {ago(stamp(order), now)}
      </T>
      <Flags order={order} now={now} />
    </Card>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.lg, paddingBottom: space.md },
  heroNumber: { fontFamily: font.display, fontSize: 76, lineHeight: 84, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  tile: { flex: 1, minHeight: 128, justifyContent: 'space-between', gap: space.lg },
  tileIcon: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
