// Mes commandes : historique du client connecté (ou commandes passées sur cet appareil).
import React, { useCallback, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { OrderSummaryLine } from '@/components/OrderParts';
import { type GuestOrder, listGuestOrders } from '@/components/client/guestOrders';
import { api } from '@/lib/api';
import { date, money, orderNo, time } from '@/lib/format';
import { useAuth, useRestaurant } from '@/lib/session';
import type { Order, OrderStatus } from '@/lib/types';
import { useQuery } from '@/lib/useQuery';
import { Button, Card, Chips, Empty, ErrorView, Header, Loading, Row, Screen, Section, StatusPill, T } from '@/ui';
import { color, space } from '@/theme';

type Filter = 'all' | 'active' | 'ready' | 'served' | 'cancelled';

const FILTERS: { key: Filter; label: string; match: (s: OrderStatus) => boolean }[] = [
  { key: 'all', label: 'Toutes', match: () => true },
  { key: 'active', label: 'En cours', match: (s) => s === 'received' || s === 'preparing' || s === 'pending_payment' },
  { key: 'ready', label: 'Prêtes', match: (s) => s === 'ready' },
  { key: 'served', label: 'Servies', match: (s) => s === 'served' },
  { key: 'cancelled', label: 'Annulées', match: (s) => s === 'cancelled' },
];

const when = (iso: string) => `${date(iso)} · ${time(iso)}`;

export default function MyOrdersScreen() {
  const { user, ready } = useAuth();
  const q = useQuery(() => api.myOrders(), [user?.id], { interval: 10000, enabled: !!user });
  const [filter, setFilter] = useState<Filter>('all');
  const [guest, setGuest] = useState<GuestOrder[]>([]);

  useFocusEffect(useCallback(() => { listGuestOrders().then(setGuest); }, []));

  if (!ready) {
    return <Screen><Header back title="Mes commandes" /><Loading /></Screen>;
  }

  if (!user) {
    return (
      <Screen>
        <Header back title="Mes commandes" />
        <Empty
          icon="user"
          title="Connectez-vous pour retrouver vos commandes"
          message="Avec un compte, votre historique, vos favoris et vos factures vous suivent sur tous vos appareils."
          action={
            <Row gap={space.sm}>
              <Button title="Connexion" size="sm" full={false} onPress={() => router.push('/login')} />
              <Button title="Inscription" size="sm" variant="secondary" full={false} onPress={() => router.push('/register')} />
            </Row>
          }
        />
        {guest.length > 0 ? (
          <Section title="Sur cet appareil">
            <View style={{ gap: space.md }}>
              {guest.map((g) => (
                <Card key={g.code} onPress={() => router.push(`/order/${g.code}`)}>
                  <Row>
                    <View style={{ flex: 1 }}>
                      <T variant="heading">Commande {orderNo(g.number)}</T>
                      <T variant="caption">{when(g.createdAt)}</T>
                    </View>
                    <Feather name="chevron-right" size={18} color={color.muted} />
                  </Row>
                </Card>
              ))}
            </View>
          </Section>
        ) : null}
      </Screen>
    );
  }

  const orders = q.data ?? [];
  const current = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const list = orders.filter((o) => current.match(o.status));
  const options = FILTERS.map((f) => {
    const n = f.key === 'all' ? 0 : orders.filter((o) => f.match(o.status)).length;
    return { key: f.key, label: f.label, count: n > 0 ? n : undefined };
  });

  let content: React.ReactNode;
  if (q.loading && !q.data) content = <Loading />;
  else if (q.error && !q.data) content = <ErrorView message={q.error} onRetry={q.refresh} />;
  else if (orders.length === 0) {
    content = (
      <Empty
        icon="book-open"
        title="Aucune commande pour l'instant"
        message="Vos commandes apparaîtront ici dès votre premier repas."
        action={<Button title="Voir le menu" full={false} onPress={() => router.replace('/')} />}
      />
    );
  } else if (list.length === 0) {
    content = <Empty icon="filter" title="Aucune commande dans cette catégorie" />;
  } else {
    content = <View style={{ gap: space.md }}>{list.map((o) => <OrderCard key={o.id} order={o} />)}</View>;
  }

  return (
    <Screen refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.refresh} tintColor={color.ink} />}>
      <Header back eyebrow={user.name} title="Mes commandes" />
      <Chips options={options} value={filter} onChange={setFilter} style={{ marginBottom: space.xl }} />
      {content}
    </Screen>
  );
}

function OrderCard({ order: o }: { order: Order }) {
  const { settings } = useRestaurant();
  return (
    <Card onPress={() => router.push(`/order/${o.code}`)}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <T variant="heading">Commande {orderNo(o.number)}</T>
          <T variant="caption">{when(o.createdAt)} · Table {o.tableNumber}</T>
        </View>
        <StatusPill status={o.status} size="sm" />
      </Row>
      <View style={{ marginVertical: space.md }}>
        <OrderSummaryLine order={o} />
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>{money(o.total, settings.currency)}</T>
        <Row gap={4}>
          <T variant="caption" color={color.inkSoft}>Voir les détails</T>
          <Feather name="chevron-right" size={14} color={color.inkSoft} />
        </Row>
      </Row>
    </Card>
  );
}
