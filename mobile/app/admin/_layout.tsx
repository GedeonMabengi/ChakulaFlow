// Espace administration : sidebar fixe (≥ 900 px) ou barre compacte + menu en feuille.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, Stack, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StaffGate } from '@/components/Staff';
import { Avatar } from '@/components/admin/AdminPage';
import { ResetSeedButton } from '@/components/ResetSeedButton';
import { useAuth, useRestaurant } from '@/lib/session';
import { IconButton, IconName, Sheet, T, tap } from '@/ui';
import { color, font, radius, space } from '@/theme';

type NavLink = { href: string; label: string };
type NavItem = NavLink & { icon: IconName; children?: NavLink[] };

const NAV: NavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: 'home' },
  { href: '/admin/orders', label: 'Commandes', icon: 'inbox' },
  {
    href: '/admin/items', label: 'Menu', icon: 'book-open',
    children: [{ href: '/admin/items', label: 'Articles' }, { href: '/admin/categories', label: 'Catégories' }],
  },
  {
    href: '/admin/stock', label: 'Stocks', icon: 'layers',
    children: [{ href: '/admin/stock/movements', label: 'Mouvements' }],
  },
  { href: '/admin/tables', label: 'Tables', icon: 'grid' },
  { href: '/admin/users', label: 'Utilisateurs', icon: 'users' },
  { href: '/admin/payments', label: 'Paiements', icon: 'credit-card' },
  { href: '/admin/invoices', label: 'Factures', icon: 'file-text' },
  { href: '/admin/reports', label: 'Rapports', icon: 'bar-chart-2' },
  { href: '/admin/settings', label: 'Paramètres', icon: 'settings' },
];

const matches = (path: string, href: string) =>
  href === '/admin' ? path === '/admin' || path === '/admin/' : path === href || path.startsWith(`${href}/`);

/** Lien enfant actif le plus précis (« Mouvements » plutôt que « Stocks »). */
const childActive = (path: string, item: NavItem, child: NavLink) => {
  if (!matches(path, child.href)) return false;
  return !(item.children ?? []).some((c) => c.href !== child.href && c.href.length > child.href.length && matches(path, c.href));
};

const sectionActive = (path: string, item: NavItem) =>
  matches(path, item.href) || (item.children ?? []).some((c) => matches(path, c.href));

const currentLabel = (path: string) => {
  for (const item of NAV) {
    const child = item.children?.find((c) => childActive(path, item, c));
    if (child) return child.label;
    if (sectionActive(path, item)) return item.label;
  }
  return 'Administration';
};

export default function AdminLayout() {
  return (
    <StaffGate roles={['admin']}>
      <AdminShell />
    </StaffGate>
  );
}

function AdminShell() {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const path = usePathname();
  const { settings } = useRestaurant();
  const [menu, setMenu] = useState(false);

  const stack = (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: color.bg },
        animation: wide ? 'none' : 'slide_from_right',
      }}
    />
  );

  if (wide) {
    return (
      <View style={st.wide}>
        <SafeAreaView edges={['top', 'bottom', 'left']} style={st.sidebar}>
          <Nav path={path} />
        </SafeAreaView>
        <View style={{ flex: 1 }}>{stack}</View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <SafeAreaView edges={['top', 'left', 'right']} style={st.topbar}>
        <View style={st.topbarInner}>
          <View style={{ flex: 1 }}>
            <T variant="label" numberOfLines={1}>{settings.restaurantName}</T>
            <Text style={st.topbarTitle} numberOfLines={1}>{currentLabel(path)}</Text>
          </View>
          <IconButton icon="menu" label="Ouvrir le menu d'administration" onPress={() => setMenu(true)} />
        </View>
      </SafeAreaView>
      <View style={{ flex: 1 }}>{stack}</View>
      <Sheet visible={menu} onClose={() => setMenu(false)} title="Administration">
        <Nav path={path} onNavigate={() => setMenu(false)} />
      </Sheet>
    </View>
  );
}

function Nav({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const { settings } = useRestaurant();
  const sheet = !!onNavigate;

  const go = (href: string) => {
    onNavigate?.();
    if (path !== href) router.navigate(href);
  };

  return (
    <View style={{ flex: 1 }}>
      {!sheet ? (
        <View style={st.brand}>
          <T variant="label">Administration</T>
          <T variant="title" numberOfLines={2} style={{ marginTop: space.xs }}>{settings.restaurantName}</T>
        </View>
      ) : null}

      <ScrollView style={{ flex: sheet ? undefined : 1 }} contentContainerStyle={{ paddingVertical: space.sm, gap: 2 }} showsVerticalScrollIndicator={false}>
        {NAV.map((item) => {
          const on = sectionActive(path, item);
          // Menu / Stocks : le parent n'est « plein » que s'il n'a pas d'enfant plus précis actif.
          const pill = on && !(item.children ?? []).some((c) => c.href !== item.href && childActive(path, item, c));
          return (
            <View key={item.href}>
              <NavRow label={item.label} icon={item.icon} active={pill} soft={on && !pill} onPress={() => go(item.href)} />
              {item.children && (on || !sheet) ? item.children
                .filter((c) => c.href !== item.href || item.children!.length > 1)
                .map((c) => (
                  <SubRow key={c.href} label={c.label} active={childActive(path, item, c)} onPress={() => go(c.href)} />
                )) : null}
            </View>
          );
        })}
      </ScrollView>

      <View style={st.foot}>
        {user ? (
          <View style={[st.row, { gap: space.md, marginBottom: space.md }]}>
            <Avatar name={user.name} size={34} tone="ink" />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong" numberOfLines={1}>{user.name}</T>
              <T variant="caption" numberOfLines={1}>{user.email ?? user.phone ?? 'Administrateur'}</T>
            </View>
          </View>
        ) : null}
        <FootLink icon="user-check" label="Espace serveur" onPress={() => go('/waiter')} />
        <FootLink icon="coffee" label="Cuisine" onPress={() => go('/kitchen')} />
        <FootLink
          icon="log-out"
          label="Déconnexion"
          onPress={async () => {
            onNavigate?.();
            await logout();
            router.replace('/staff/login');
          }}
        />
        <View style={{ marginTop: space.md }}>
          <ResetSeedButton />
        </View>
      </View>
    </View>
  );
}

function NavRow({ label, icon, active, soft, onPress }: {
  label: string; icon: IconName; active: boolean; soft: boolean; onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [
        st.navRow,
        active && { backgroundColor: color.ink },
        !active && pressed && { backgroundColor: color.sunk },
      ]}
    >
      <Feather name={icon} size={17} color={active ? color.onInk : soft ? color.ink : color.inkSoft} />
      <Text style={[st.navText, { color: active ? color.onInk : color.ink }, (active || soft) && { fontFamily: font.semibold }]}>{label}</Text>
    </Pressable>
  );
}

function SubRow({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [st.subRow, pressed && { opacity: 0.6 }]}
    >
      <View style={[st.subMark, active && { backgroundColor: color.accent }]} />
      <Text style={[st.subText, active && { color: color.ink, fontFamily: font.semibold }]}>{label}</Text>
    </Pressable>
  );
}

function FootLink({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [st.row, { gap: space.md, paddingVertical: space.sm }, pressed && { opacity: 0.6 }]}
    >
      <Feather name={icon} size={15} color={color.inkSoft} />
      <Text style={st.footText}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  wide: { flex: 1, flexDirection: 'row', backgroundColor: color.bg },
  sidebar: {
    width: 248, backgroundColor: color.surfaceAlt, paddingHorizontal: space.lg,
    borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: color.lineStrong,
  },
  brand: { paddingTop: space.xl, paddingBottom: space.lg, paddingHorizontal: space.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  navRow: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, height: 40,
    paddingHorizontal: space.md, borderRadius: radius.pill,
  },
  navText: { fontFamily: font.medium, fontSize: 14 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, height: 32, paddingLeft: space.md + 8 },
  subMark: { width: 4, height: 4, borderRadius: 2, backgroundColor: color.lineStrong, marginLeft: 6 },
  subText: { fontFamily: font.medium, fontSize: 13, color: color.inkSoft },
  foot: {
    paddingTop: space.lg, paddingBottom: space.lg, paddingHorizontal: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.lineStrong,
  },
  footText: { fontFamily: font.medium, fontSize: 13, color: color.inkSoft },
  topbar: { backgroundColor: color.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  topbarInner: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.sm },
  topbarTitle: { fontFamily: font.display, fontSize: 20, color: color.ink, letterSpacing: -0.3 },
});
