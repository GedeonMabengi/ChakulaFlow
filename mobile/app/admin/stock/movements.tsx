// Mouvements de stock : « pourquoi mon stock est-il passé de 30 à 18 ? ». Groupés par jour, filtrables.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api, useItems, useStockMovements } from '@/lib/data';
import { orderNo, time } from '@/lib/format';
import type { StockMovement, StockMovementType } from '@/lib/types';
import { Card, Chips, Pill, Row, T, tap } from '@/ui';
import { color, font, space } from '@/theme';
import { AdminPage, capitalize, isoDay, QueryState } from '@/components/admin/AdminPage';
import { attempt } from '@/components/admin/Controls';
import { movementLabel, StockBadge } from '@/components/admin/Stock';

type TypeKey = 'all' | StockMovementType;
const TYPES: StockMovementType[] = ['order', 'restock', 'adjustment', 'loss', 'cancel'];

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const k = isoDay(d);
  const today = isoDay();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (k === today) return "Aujourd'hui";
  if (k === isoDay(y)) return 'Hier';
  return capitalize(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
};

/** Ouvre la commande liée à partir de son numéro. */
const openOrder = (n: number) => attempt(async () => {
  const found = (await api.orders({ q: String(n) })).find((o) => o.number === n)
    ?? (await api.orders({ q: String(n), paid: false })).find((o) => o.number === n);
  if (!found) throw new Error(`Commande ${orderNo(n)} introuvable.`);
  router.push(`/admin/orders/${found.id}`);
});

export default function AdminStockMovements() {
  const { itemId } = useLocalSearchParams<{ itemId?: string }>();
  const iid = itemId && /^\d+$/.test(itemId) ? Number(itemId) : undefined;
  const [type, setType] = useState<TypeKey>('all');

  const q = useStockMovements({ itemId: iid, type: type === 'all' ? undefined : type });
  const items = useItems();
  const item = iid === undefined ? null : (items.data ?? []).find((i) => i.id === iid) ?? null;

  const groups = useMemo(() => {
    const out: { key: string; label: string; rows: StockMovement[] }[] = [];
    for (const m of q.data ?? []) {
      const key = isoDay(new Date(m.createdAt));
      const last = out[out.length - 1];
      if (last && last.key === key) last.rows.push(m);
      else out.push({ key, label: dayLabel(m.createdAt), rows: [m] });
    }
    return out;
  }, [q.data]);

  return (
    <AdminPage
      back="/admin/stock"
      eyebrow="Stocks · traçabilité"
      title="Mouvements"
      subtitle={item ? `Historique de ${item.name}` : 'Toutes les entrées et sorties de stock'}
    >
      {item ? (
        <Card style={{ marginBottom: space.lg }}>
          <Row gap={space.md} wrap style={{ justifyContent: 'space-between' }}>
            <View>
              <T variant="caption">Stock actuel · {item.name}</T>
              <T variant="number">{item.stock}</T>
            </View>
            <Row gap={space.md}>
              <StockBadge item={item} size="md" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Voir tous les articles"
                onPress={() => { tap(); router.replace('/admin/stock/movements'); }}
                style={({ pressed }) => [st.clear, pressed && { opacity: 0.6 }]}
              >
                <Text style={st.clearText}>Tous les articles</Text>
              </Pressable>
            </Row>
          </Row>
        </Card>
      ) : null}

      <Chips<TypeKey>
        style={{ marginBottom: space.lg }}
        value={type}
        onChange={setType}
        options={[{ key: 'all', label: 'Tous' }, ...TYPES.map((t) => ({ key: t, label: movementLabel[t] }))]}
      />

      <QueryState
        q={q}
        empty={{ icon: 'activity', title: 'Aucun mouvement', message: 'Les ventes, réapprovisionnements, corrections et pertes apparaîtront ici.' }}
      >
        {() => (
          <View style={{ gap: space.xl }}>
            {groups.map((g) => (
              <View key={g.key}>
                <T variant="label" style={{ marginBottom: space.sm }}>{g.label}</T>
                <Card padded={false}>
                  {g.rows.map((m, i) => <MovementRow key={m.id} m={m} last={i === g.rows.length - 1} showItem={!item} />)}
                </Card>
              </View>
            ))}
          </View>
        )}
      </QueryState>
    </AdminPage>
  );
}

function MovementRow({ m, last, showItem }: { m: StockMovement; last: boolean; showItem: boolean }) {
  const up = m.delta > 0;
  const tone = up ? color.success : color.danger;
  // Avec l'article en titre, le type passe en détail ; filtré sur un article, le type devient le titre.
  const title = showItem ? m.itemName : m.type === 'order' ? 'Vente' : movementLabel[m.type];
  const detail = [showItem && m.type !== 'order' ? movementLabel[m.type] : null, m.reason].filter(Boolean).join(' · ');
  return (
    <View style={[st.row, !last && st.sep]}>
      <T variant="caption" style={st.time}>{time(m.createdAt)}</T>
      <Text style={[st.delta, { color: tone }]}>{up ? '+' : '−'}{Math.abs(m.delta)}</Text>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T variant="bodyStrong" numberOfLines={1}>
          {title}
          {m.orderNumber !== null ? <T variant="body" color={color.inkSoft}>{`  ·  Commande ${orderNo(m.orderNumber)}`}</T> : null}
        </T>
        {detail ? <T variant="small" numberOfLines={2}>{detail}</T> : null}
        {m.userName ? <T variant="caption">par {m.userName}</T> : null}
      </View>
      {m.orderNumber !== null ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Ouvrir la commande ${m.orderNumber}`}
          hitSlop={8}
          onPress={() => { tap(); openOrder(m.orderNumber!); }}
          style={({ pressed }) => [pressed && { opacity: 0.6 }]}
        >
          <Pill label={orderNo(m.orderNumber)} icon="external-link" size="sm" />
        </Pressable>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  time: { width: 44, paddingTop: 3, fontVariant: ['tabular-nums'] },
  delta: { width: 52, fontFamily: font.display, fontSize: 20, lineHeight: 24, fontVariant: ['tabular-nums'], textAlign: 'right' },
  clear: { paddingHorizontal: space.md, height: 32, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: color.line },
  clearText: { fontFamily: font.medium, fontSize: 13, color: color.ink },
});
