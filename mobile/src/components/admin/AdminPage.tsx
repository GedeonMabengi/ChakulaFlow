// Briques de page de l'espace administration : conteneur, en-tête, panneaux, états de chargement.
import React, { useEffect, useState } from 'react';
import { RefreshControl, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { Card, Empty, ErrorView, Field, IconButton, IconName, Loading, Notice, Row, Screen, T } from '@/ui';
import { color, font, space } from '@/theme';
import type { OrderSource, PaymentSummary } from '@/lib/types';

/** Largeur max du contenu admin sur grand écran. */
export const PAGE_MAX = 1200;

/** Page admin : fond crème, largeur max, en-tête serif, pull-to-refresh optionnel. */
export function AdminPage({
  title, eyebrow, subtitle, actions, back, refreshing, onRefresh, footer, children,
}: {
  title: string; eyebrow?: string; subtitle?: string; actions?: React.ReactNode;
  /** Route de repli si l'historique est vide (affiche une flèche retour). */
  back?: string;
  refreshing?: boolean; onRefresh?: () => void; footer?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <Screen
      wide
      footer={footer}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={color.ink} /> : undefined}
    >
      <View style={st.page}>
        <View style={st.header}>
          {back ? (
            <View style={{ marginBottom: space.lg }}>
              <IconButton
                icon="arrow-left"
                label="Retour"
                onPress={() => (router.canGoBack() ? router.back() : router.replace(back))}
              />
            </View>
          ) : null}
          <View style={st.headerRow}>
            <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 220 }}>
              {eyebrow ? <T variant="label" style={{ marginBottom: space.xs }}>{eyebrow}</T> : null}
              <T variant="display">{title}</T>
              {subtitle ? <T variant="small" style={{ marginTop: space.xs }}>{subtitle}</T> : null}
            </View>
            {actions ? <Row gap={space.sm} wrap>{actions}</Row> : null}
          </View>
        </View>
        {children}
      </View>
    </Screen>
  );
}

/** Carte titrée (titre en `label`, action à droite). */
export function Panel({ title, action, children, style, padded = true }: {
  title?: string; action?: React.ReactNode; children: React.ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean;
}) {
  return (
    <Card style={style} padded={padded}>
      {title || action ? (
        <View style={[st.panelHead, !padded && { paddingHorizontal: space.lg, paddingTop: space.lg }]}>
          {title ? <T variant="label">{title}</T> : <View />}
          {action}
        </View>
      ) : null}
      {children}
    </Card>
  );
}

/** Colonnes qui passent à la ligne sous `min` px chacune (2 colonnes sur desktop, 1 sur mobile). */
export function Grid({ children, min = 300, gap = space.lg, style }: {
  children: React.ReactNode; min?: number; gap?: number; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap, alignItems: 'flex-start' }, style]}>
      {React.Children.toArray(children).map((c, i) => (
        <View key={i} style={{ flexGrow: 1, flexBasis: min, minWidth: Math.min(min, 260) }}>{c}</View>
      ))}
    </View>
  );
}

type QueryLike<T> = { data: T | null; loading: boolean; error: string | null; refresh: () => unknown };

/** Chargement / erreur / vide, puis le contenu. Les données déjà chargées restent affichées pendant un rechargement. */
export function QueryState<T>({ q, children, empty, isEmpty }: {
  q: QueryLike<T>; children: (data: T) => React.ReactNode;
  empty?: { title: string; message?: string; icon?: IconName; action?: React.ReactNode };
  isEmpty?: (data: T) => boolean;
}) {
  if (q.data === null) {
    if (!q.loading && q.error) return <ErrorView message={q.error} onRetry={() => { q.refresh(); }} />;
    return <View style={{ minHeight: 240 }}><Loading /></View>;
  }
  const data = q.data;
  const blank = isEmpty ? isEmpty(data) : Array.isArray(data) && data.length === 0;
  return (
    <>
      {q.error ? (
        <View style={{ marginBottom: space.lg }}>
          <Notice tone="warning" title="Actualisation impossible" message={q.error} />
        </View>
      ) : null}
      {blank && empty ? <Card><Empty {...empty} /></Card> : children(data)}
    </>
  );
}

/** Champ de recherche sans marge basse. */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <Field
      icon="search"
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      autoCorrect={false}
      autoCapitalize="none"
      returnKeyType="search"
      accessibilityLabel={placeholder}
      style={{ marginBottom: 0, flexGrow: 1, flexBasis: 260 }}
    />
  );
}

/** Ligne de filtres : recherche + contrôles, qui passe à la ligne sur mobile. */
export function FilterBar({ children }: { children: React.ReactNode }) {
  return <View style={st.filterBar}>{children}</View>;
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Monogramme rond. */
export function Avatar({ name, size = 36, tone = 'alt' }: { name: string; size?: number; tone?: 'alt' | 'ink' }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('') || '?';
  const ink = tone === 'ink';
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
      backgroundColor: ink ? color.ink : color.surfaceAlt,
    }}>
      <Text style={{ fontFamily: font.semibold, fontSize: size * 0.36, color: ink ? color.onInk : color.inkSoft }}>{initials}</Text>
    </View>
  );
}

/** Petit indicateur secondaire (libellé + valeur), plus discret que `Stat`. */
export function MiniStat({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 140, paddingVertical: space.sm }}>
      <T variant="label">{label}</T>
      <T variant="heading" color={tone} style={{ marginTop: space.xs, fontVariant: ['tabular-nums'], fontSize: 20, lineHeight: 26 }}>{value}</T>
    </View>
  );
}

// ── Helpers ───────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0');

/** Date locale « YYYY-MM-DD ». */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Minuit local il y a `days` jours, en ISO UTC. */
export const startOfDayISO = (days = 0) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return d.toISOString();
};

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const providerLabel: Record<PaymentSummary['provider'], string> = {
  cinetpay: 'CinetPay',
  cash: 'Caisse',
  manual: 'Manuel',
};

export const sourceLabel: Record<OrderSource, string> = {
  client: 'Client',
  assisted: 'Assistée',
};

/** « 12 min » ou « — ». */
export const minutes = (m: number | null) => (m === null ? '—' : `${Math.round(m)} min`);

/** « 1 article » / « 3 articles ». */
export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

const st = StyleSheet.create({
  page: { width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center' },
  header: { paddingTop: space.xl, paddingBottom: space.xl },
  headerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.lg },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.lg, gap: space.md },
  filterBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, marginBottom: space.lg },
});
