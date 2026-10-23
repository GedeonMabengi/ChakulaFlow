// Dashboard administrateur : vue instantanée du restaurant, mise à jour à chaque écriture du store.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useDashboard, useOrders } from '@/lib/data';
import { money, orderNo, tableNo, time } from '@/lib/format';
import { useAuth, useRestaurant } from '@/lib/session';
import type { Dashboard, MenuItem, Order } from '@/lib/types';
import { Button, Card, Row, Section, Stat, StatusPill, T, TextLink } from '@/ui';
import { color, space } from '@/theme';
import { NotificationsBell } from '@/components/Staff';
import { ResetSeedButton } from '@/components/ResetSeedButton';
import { AdminPage, capitalize, Grid, minutes, MiniStat, Panel, plural, QueryState } from '@/components/admin/AdminPage';
import { HBars } from '@/components/admin/Bars';
import { StockBadge } from '@/components/admin/Stock';

export default function AdminDashboard() {
  const q = useDashboard();
  const recent = useOrders();
  const { user } = useAuth();
  const today = capitalize(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
  const first = user?.name.trim().split(/\s+/)[0];

  return (
    <AdminPage
      eyebrow={today}
      title={first ? `Bonjour, ${first}` : 'Tableau de bord'}
      subtitle="Vue instantanée du restaurant"
      actions={<NotificationsBell onOpenOrder={(id) => router.push(`/admin/orders/${id}`)} />}
    >
      <QueryState q={q}>
        {(d) => <Overview d={d} recent={(recent.data ?? []).slice(0, 6)} />}
      </QueryState>
      <View style={{ alignItems: 'center', marginTop: space.xxl }}>
        <ResetSeedButton />
      </View>
    </AdminPage>
  );
}

function Overview({ d, recent }: { d: Dashboard; recent: Order[] }) {
  const { settings } = useRestaurant();
  const cur = settings.currency;
  const alerts = d.outOfStock.length + d.lowStock.length;
  const waiting = d.counts.received;

  return (
    <View>
      <Row wrap gap={space.md} style={{ marginBottom: space.md }}>
        <Stat icon="trending-up" label="CA du jour" value={money(d.revenueToday, cur)} hint="Commandes payées" />
        <Stat icon="inbox" label="Commandes" value={d.ordersToday} hint="Payées aujourd'hui" />
        <Stat icon="loader" label="En préparation" value={d.counts.preparing} tone={d.counts.preparing ? color.warning : undefined} />
      </Row>
      <Row wrap gap={space.md} style={{ marginBottom: space.xl }}>
        <Stat icon="check-circle" label="Servies" value={d.counts.served} hint="Aujourd'hui" />
        <Stat
          icon="clock"
          label="En attente"
          value={waiting}
          tone={waiting ? color.info : undefined}
          hint={d.counts.pending_payment ? `+ ${plural(d.counts.pending_payment, 'non payée', 'non payées')}` : 'À lancer en cuisine'}
        />
        <Stat
          icon="alert-triangle"
          label="Stock faible"
          value={alerts}
          tone={alerts ? color.warning : undefined}
          hint={d.outOfStock.length ? `dont ${d.outOfStock.length} en rupture` : 'Aucune rupture'}
        />
      </Row>

      <Card style={{ marginBottom: space.xl }}>
        <Row wrap gap={space.lg}>
          <MiniStat label="CA 7 jours" value={money(d.revenueWeek, cur)} />
          <MiniStat label="Prêtes" value={d.counts.ready} tone={d.counts.ready ? color.success : undefined} />
          <MiniStat label="Annulées" value={d.counts.cancelled} tone={d.counts.cancelled ? color.danger : undefined} />
          <MiniStat label="Préparation moy." value={minutes(d.avgPrepMinutes)} />
        </Row>
      </Card>

      <Section title="Actions rapides">
        <Row wrap gap={space.sm}>
          <Button title="Ajouter un article" icon="plus" size="sm" full={false} onPress={() => router.push('/admin/items/new')} />
          <Button title="Nouvelle commande" icon="plus-circle" size="sm" variant="secondary" full={false} onPress={() => router.push('/waiter/new')} />
          <Button title="Gestion du stock" icon="layers" size="sm" variant="secondary" full={false} onPress={() => router.push('/admin/stock')} />
          <Button title="Voir les commandes" icon="inbox" size="sm" variant="secondary" full={false} onPress={() => router.push('/admin/orders')} />
        </Row>
      </Section>

      <Grid min={340}>
        <Panel title="Meilleures ventes du jour">
          {d.topItems.length ? (
            <HBars
              highlight={0}
              data={d.topItems.map((t) => ({ label: t.name, value: t.quantity, display: `${t.quantity} · ${money(t.revenue, cur)}` }))}
            />
          ) : <T variant="small">Aucune vente payée aujourd'hui.</T>}
        </Panel>

        <Panel title="Alertes stock" action={<TextLink title="Gérer" onPress={() => router.push('/admin/stock')} />}>
          {alerts ? (
            <View>
              {[...d.outOfStock, ...d.lowStock].slice(0, 8).map((it, i, arr) => (
                <StockLine key={it.id} item={it} last={i === arr.length - 1} />
              ))}
            </View>
          ) : <T variant="small">Tous les articles sont au-dessus de leur seuil.</T>}
        </Panel>
      </Grid>

      <Panel
        title="Dernières commandes"
        style={{ marginTop: space.lg }}
        action={<TextLink title="Tout voir" onPress={() => router.push('/admin/orders')} />}
      >
        {recent.length ? recent.map((o, i) => (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityLabel={`Commande ${o.number}`}
            onPress={() => router.push(`/admin/orders/${o.id}`)}
            style={({ pressed }) => [st.line, i < recent.length - 1 && st.sep, pressed && { opacity: 0.6 }]}
          >
            <T variant="bodyStrong" style={st.num}>{orderNo(o.number)}</T>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="body" numberOfLines={1}>{tableNo(o.tableNumber)} · {o.customerName ?? (o.source === 'assisted' ? 'Commande assistée' : 'Client invité')}</T>
              <T variant="caption">{time(o.createdAt)} · {money(o.total, cur)}</T>
            </View>
            <StatusPill status={o.status} size="sm" />
          </Pressable>
        )) : <T variant="small">Les nouvelles commandes apparaîtront ici en direct.</T>}
      </Panel>
    </View>
  );
}

function StockLine({ item, last }: { item: MenuItem; last: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${item.stock} en stock`}
      onPress={() => router.push(`/admin/stock/movements?itemId=${item.id}`)}
      style={({ pressed }) => [st.line, !last && st.sep, pressed && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="body" numberOfLines={1}>{item.name}</T>
        <T variant="caption">{item.stock} en stock · seuil {item.alertThreshold}</T>
      </View>
      <StockBadge item={item} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  num: { width: 64, fontVariant: ['tabular-nums'] },
});
