// Accueil / Menu : écran d'entrée. Le panier reste discret (barre flottante).
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DishCard } from '@/components/client/DishCard';
import { listGuestOrders } from '@/components/client/guestOrders';
import { api } from '@/lib/api';
import { money, orderNo, statusLabel } from '@/lib/format';
import { homeFor, useAuth, useCart, useRestaurant } from '@/lib/session';
import type { MenuItem, Order } from '@/lib/types';
import { useQuery } from '@/lib/useQuery';
import {
  alertError, Button, Card, Chips, Empty, ErrorView, Field, IconButton, Loading, Row, Screen, Sheet, T, TextLink, tap, useToast,
} from '@/ui';
import { color, radius, shadow, space } from '@/theme';

const MAX_WIDTH = 1120;
const GAP = space.lg;
const ACTIVE_FOR_MS = 12 * 60 * 60 * 1000;

type Filter = 'all' | 'fav' | number;

const service = () => {
  const h = new Date().getHours();
  return h < 11 ? 'Service du matin' : h < 15 ? 'Service du midi' : h < 18 ? "Service de l'après-midi" : 'Service du soir';
};

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function MenuScreen() {
  const { user, logout } = useAuth();
  const { settings, reload: reloadSettings } = useRestaurant();
  const cart = useCart();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const q = useQuery(() => api.menu(), [user?.id]);

  const [filter, setFilter] = useState<Filter>('all');
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');
  const [profile, setProfile] = useState(false);
  const [active, setActive] = useState<Order | null>(null);
  const [gridW, setGridW] = useState(0);

  // Bandeau « Commande en cours » : la plus récente commande passée sur cet appareil.
  const checkActive = useCallback(async () => {
    const [last] = await listGuestOrders();
    if (!last || Date.now() - new Date(last.createdAt).getTime() > ACTIVE_FOR_MS) { setActive(null); return; }
    try {
      const o = await api.orderByCode(last.code);
      setActive(o.status === 'served' || o.status === 'cancelled' ? null : o);
    } catch {
      setActive(null);
    }
  }, []);
  useFocusEffect(useCallback(() => { checkActive(); }, [checkActive]));

  const data = q.data;
  const hasFav = !!user && !!data?.items.some((i) => i.favorite);
  const f: Filter = filter === 'fav' && !hasFav ? 'all' : filter;

  const groups = useMemo(() => {
    if (!data) return [];
    const s = norm(search.trim());
    const items = data.items.filter((i) =>
      (f === 'all' || (f === 'fav' ? !!i.favorite : i.categoryId === f))
      && (!s || norm(i.name).includes(s) || norm(i.description).includes(s)));
    return data.categories
      .map((c) => ({ category: c, items: items.filter((i) => i.categoryId === c.id) }))
      .filter((g) => g.items.length > 0);
  }, [data, f, search]);

  const options: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Tout' },
    ...(hasFav ? [{ key: 'fav' as const, label: 'Favoris' }] : []),
    ...(data?.categories ?? []).map((c) => ({ key: c.id, label: c.name })),
  ];

  const cols = width >= 1000 ? 3 : width >= 640 ? 2 : 1;
  const gridWidth = gridW || Math.min(width, MAX_WIDTH) - space.xl * 2;
  const cardW = Math.floor((gridWidth - GAP * (cols - 1)) / cols);
  const wide = width >= 640;

  const add = (item: MenuItem, n: number) => {
    cart.add(item, n);
    toast(`${n} × ${item.name} ajouté`);
  };

  const toggleFavorite = async (item: MenuItem) => {
    const setFav = (v: boolean) =>
      q.setData((d) => d && { ...d, items: d.items.map((i) => (i.id === item.id ? { ...i, favorite: v } : i)) });
    setFav(!item.favorite);
    try {
      const r = await api.toggleFavorite(item.id);
      setFav(r.favorite);
    } catch (e) {
      setFav(!!item.favorite);
      alertError(e);
    }
  };

  const refresh = () => { q.refresh(); checkActive(); reloadSettings(); };

  let content: React.ReactNode;
  if (q.loading && !data) {
    content = <View style={{ paddingVertical: space.xxxl }}><Loading /></View>;
  } else if (q.error && !data) {
    content = <ErrorView message={q.error} onRetry={q.refresh} />;
  } else if (!data || data.items.length === 0) {
    content = <Empty icon="book-open" title="Le menu arrive bientôt" message="Revenez dans quelques instants." />;
  } else if (groups.length === 0) {
    content = (
      <Empty
        icon="search"
        title="Aucun plat ne correspond"
        message={search ? `Rien pour « ${search.trim()} ».` : 'Cette sélection est vide pour le moment.'}
        action={<Button title="Voir tout le menu" variant="secondary" full={false} onPress={() => { setFilter('all'); setSearch(''); }} />}
      />
    );
  } else {
    content = (
      <View onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
        {groups.map((g) => (
          <View key={g.category.id} style={{ marginBottom: space.xxl }}>
            <Row style={st.groupHead}>
              <T variant="title">{g.category.name}</T>
              <T variant="caption">{g.items.length}</T>
            </Row>
            <View style={st.grid}>
              {g.items.map((item) => (
                <DishCard
                  key={item.id}
                  item={item}
                  width={cardW}
                  currency={settings.currency}
                  inCart={cart.quantityOf(item.id)}
                  onAdd={(n) => add(item, n)}
                  onToggleFavorite={user ? () => { toggleFavorite(item); } : undefined}
                />
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Screen
        wide
        contentStyle={{ maxWidth: MAX_WIDTH, paddingBottom: cart.count > 0 ? 120 : space.xxxl }}
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={refresh} tintColor={color.ink} />}
      >
        {/* En-tête */}
        <View style={st.top}>
          <T variant="label" numberOfLines={1} style={{ flex: 1 }}>{service()}</T>
          <Row gap={space.lg}>
            {user ? (
              <>
                <TextLink title="Mes commandes" onPress={() => router.push('/orders')} />
                <IconButton icon="user" label="Mon profil" onPress={() => setProfile(true)} />
              </>
            ) : (
              <>
                <TextLink title="Connexion" onPress={() => router.push('/login')} />
                <Button title="Inscription" size="sm" full={false} onPress={() => router.push('/register')} />
              </>
            )}
          </Row>
        </View>

        <T variant="display" style={wide ? st.brandWide : undefined}>{settings.restaurantName}</T>
        <T variant="small" style={{ marginTop: space.sm, maxWidth: 440 }}>
          {user ? `Bienvenue, ${user.name.split(' ')[0]}. ` : 'Bienvenue. '}
          Choisissez vos plats depuis votre table, nous vous servons dès que c'est prêt.
        </T>

        {active ? (
          <Card onPress={() => router.push(`/order/${active.code}`)} style={{ marginTop: space.xl }}>
            <Row>
              <View style={st.bannerIcon}><Feather name="clock" size={16} color={color.accent} /></View>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">Commande en cours {orderNo(active.number)}</T>
                <T variant="small">{statusLabel[active.status]} · Table {active.tableNumber}</T>
              </View>
              <Feather name="chevron-right" size={18} color={color.muted} />
            </Row>
          </Card>
        ) : null}

        {/* Catégories + recherche discrète */}
        <Row gap={space.sm} style={{ marginTop: space.xxl, marginBottom: searching ? space.lg : space.xl }}>
          <IconButton
            icon={searching ? 'x' : 'search'}
            label={searching ? 'Fermer la recherche' : 'Rechercher un plat'}
            onPress={() => { setSearching((v) => !v); setSearch(''); }}
          />
          <Chips style={{ flex: 1 }} options={options} value={f} onChange={setFilter} />
        </Row>
        {searching ? (
          <Field
            autoFocus
            icon="search"
            placeholder="Rechercher un plat"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            autoCorrect={false}
            style={{ marginBottom: space.xl }}
          />
        ) : null}

        {content}

        <View style={{ alignItems: 'center', marginTop: space.xl }}>
          <TextLink title="Espace personnel" color={color.muted} onPress={() => router.push('/staff/login')} />
        </View>
      </Screen>

      {/* Indicateur discret de commande */}
      {cart.count > 0 ? (
        <View pointerEvents="box-none" style={[st.barWrap, { bottom: Math.max(insets.bottom, space.lg) }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Commander : ${cart.count} article${cart.count > 1 ? 's' : ''}, ${money(cart.subtotal, settings.currency)}`}
            onPress={() => { tap(); router.push('/checkout'); }}
            style={({ pressed }) => [st.bar, pressed && { opacity: 0.9 }]}
          >
            <T variant="bodyStrong" color={color.onInk} style={{ fontVariant: ['tabular-nums'] }}>
              {cart.count} article{cart.count > 1 ? 's' : ''} · {money(cart.subtotal, settings.currency)}
            </T>
            <Row gap={6}>
              <T variant="bodyStrong" color={color.onInk}>Commander</T>
              <Feather name="arrow-right" size={16} color={color.onInk} />
            </Row>
          </Pressable>
        </View>
      ) : null}

      <Sheet visible={profile} onClose={() => setProfile(false)} title={user?.name ?? 'Mon profil'}>
        {user ? (
          <View style={{ gap: space.sm }}>
            <T variant="small" style={{ marginBottom: space.lg }}>
              {[user.email, user.phone].filter(Boolean).join(' · ') || 'Client'}
            </T>
            {user.role !== 'client' ? (
              <Button
                title="Mon espace"
                icon="briefcase"
                variant="secondary"
                onPress={() => { setProfile(false); router.push(homeFor(user.role)); }}
              />
            ) : null}
            <Button
              title="Mes commandes"
              icon="list"
              variant="secondary"
              onPress={() => { setProfile(false); router.push('/orders'); }}
            />
            <Button
              title="Déconnexion"
              icon="log-out"
              variant="ghost"
              onPress={async () => {
                setProfile(false);
                await logout();
                toast('Vous êtes déconnecté', 'info');
              }}
            />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.lg, marginBottom: space.xl, minHeight: 40 },
  brandWide: { fontSize: 46, lineHeight: 52, letterSpacing: -1 },
  bannerIcon: {
    width: 40, height: 40, borderRadius: radius.pill, backgroundColor: color.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  groupHead: { justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  barWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: space.xl },
  bar: {
    width: '100%', maxWidth: 480, height: 58, borderRadius: radius.pill, backgroundColor: color.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl,
    ...shadow.soft,
  },
});
