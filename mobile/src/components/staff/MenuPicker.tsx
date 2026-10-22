// Menu compact pour la saisie serveur : recherche, catégories, quantités.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { money } from '@/lib/format';
import { type Cart, unitPrice, useRestaurant } from '@/lib/session';
import type { Category, MenuItem } from '@/lib/types';
import { Chips, Empty, Field, Pill, Row, Stepper, T, tap } from '@/ui';
import { color, space } from '@/theme';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Raison pour laquelle l'article ne peut pas être commandé, sinon null. */
export const blockedReason = (it: MenuItem) => (!it.available ? 'Indisponible' : it.stock <= 0 ? 'Épuisé' : null);

export function MenuPicker({ categories, items, cart }: { categories: Category[]; items: MenuItem[]; cart: Cart }) {
  const { settings } = useRestaurant();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(0);
  const needle = norm(q.trim());
  // La recherche porte sur tout le menu, sinon on filtre par catégorie.
  const list = items.filter((it) => (needle ? norm(it.name).includes(needle) : cat === 0 || it.categoryId === cat));

  return (
    <View>
      <Field
        icon="search"
        placeholder="Rechercher un plat…"
        value={q}
        onChangeText={setQ}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Rechercher un plat"
        style={{ marginBottom: space.md }}
      />
      {!needle ? (
        <Chips
          options={[{ key: 0, label: 'Tout' }, ...categories.map((c) => ({ key: c.id, label: c.name }))]}
          value={cat}
          onChange={setCat}
          style={{ marginBottom: space.md }}
        />
      ) : null}

      {list.length === 0 ? (
        <Empty icon="search" title="Aucun plat" message={needle ? `Rien ne correspond à « ${q.trim()} ».` : 'Cette catégorie est vide.'} />
      ) : (
        <View>
          {list.map((it, i) => {
            const off = blockedReason(it);
            const qty = cart.quantityOf(it.id);
            const max = Math.min(99, Math.max(0, it.stock));
            const low = !off && it.stock <= it.alertThreshold;
            return (
              <View key={it.id} style={[st.row, i > 0 && st.sep, off ? { opacity: 0.45 } : null]}>
                <Pressable
                  style={{ flex: 1 }}
                  disabled={!!off || qty >= max}
                  onPress={() => { tap(); cart.set(it, qty + 1); }}
                  accessibilityRole="button"
                  accessibilityLabel={`Ajouter ${it.name}`}
                >
                  <T variant="bodyStrong" numberOfLines={1}>{it.name}</T>
                  <Row gap={space.sm}>
                    <T variant="small" style={{ fontVariant: ['tabular-nums'] }}>{money(unitPrice(it), settings.currency)}</T>
                    {it.promoPrice != null ? (
                      <T variant="caption" style={{ textDecorationLine: 'line-through' }}>{money(it.price, settings.currency)}</T>
                    ) : null}
                    {low ? <T variant="caption" color={color.warning}>Plus que {it.stock}</T> : null}
                  </Row>
                </Pressable>
                {off ? (
                  <Pill label={off} size="sm" />
                ) : (
                  <Stepper size="sm" value={qty} max={max} onChange={(v) => cart.set(it, v)} />
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 60 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
});
