// Carte d'un plat du menu client : image, nom, description, prix, temps, favori, quantité + Ajouter.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { DishImage } from '@/components/DishImage';
import { money } from '@/lib/format';
import { unitPrice } from '@/lib/session';
import type { MenuItem } from '@/lib/types';
import { Button, Card, Pill, Row, Stepper, T, tap } from '@/ui';
import { color, font, radius, space } from '@/theme';

export function DishCard({ item, currency, inCart, width, onAdd, onToggleFavorite }: {
  item: MenuItem;
  currency: string;
  /** Quantité déjà dans la commande en cours. */
  inCart: number;
  width: number;
  onAdd: (quantity: number) => void;
  /** Absent quand le client n'est pas connecté (pas de favori). */
  onToggleFavorite?: () => void;
}) {
  const [qty, setQty] = useState(1);
  const off = !item.available || item.stock <= 0;
  const remaining = Math.min(item.stock, 99) - inCart;
  const canAdd = !off && remaining > 0;
  const max = Math.max(1, remaining);
  const value = canAdd ? Math.min(qty, max) : 1;
  const promo = item.promoPrice != null && item.promoPrice < item.price;

  return (
    <Card padded={false} style={[{ width }, off && { opacity: 0.55 }]}>
      <View>
        <DishImage uri={item.imageUrl} name={item.name} />
        {off || promo ? (
          <View style={st.badge}>
            <Pill
              size="sm"
              bg={color.surface}
              fg={off ? color.inkSoft : color.accent}
              label={!item.available ? 'Indisponible' : off ? 'Épuisé' : 'Offre'}
            />
          </View>
        ) : null}
        {onToggleFavorite ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.favorite ? `Retirer ${item.name} des favoris` : `Ajouter ${item.name} aux favoris`}
            accessibilityState={{ selected: !!item.favorite }}
            hitSlop={6}
            onPress={() => { tap(); onToggleFavorite(); }}
            style={({ pressed }) => [st.fav, item.favorite && { backgroundColor: color.accentSoft }, pressed && { opacity: 0.7 }]}
          >
            <Feather name="star" size={16} color={item.favorite ? color.accent : color.ink} />
          </Pressable>
        ) : null}
      </View>

      <View style={st.body}>
        <T style={st.name} numberOfLines={2}>{item.name}</T>
        {item.description ? <T variant="small" numberOfLines={2} style={{ marginTop: 4 }}>{item.description}</T> : null}

        <Row style={{ justifyContent: 'space-between', marginTop: space.md }}>
          <Row gap={space.sm}>
            {promo ? (
              <T variant="small" color={color.muted} style={{ textDecorationLine: 'line-through' }}>{money(item.price, currency)}</T>
            ) : null}
            <T variant="bodyStrong" color={promo ? color.accent : color.ink} style={{ fontVariant: ['tabular-nums'] }}>
              {money(unitPrice(item), currency)}
            </T>
          </Row>
          {item.prepMinutes ? (
            <Row gap={4} style={{ flexShrink: 0 }}>
              <Feather name="clock" size={12} color={color.muted} />
              <T variant="caption">{item.prepMinutes} min</T>
            </Row>
          ) : null}
        </Row>

        <View style={st.controls}>
          {inCart > 0 ? (
            <Row gap={6} style={{ marginBottom: space.md }}>
              <Feather name="check" size={12} color={color.accent} />
              <T variant="caption" color={color.accent}>{inCart} dans votre commande</T>
            </Row>
          ) : null}
          <Row style={{ justifyContent: 'space-between' }}>
            <Stepper size="sm" value={value} min={1} max={canAdd ? max : 1} onChange={setQty} />
            <Button
              title="Ajouter"
              size="sm"
              full={false}
              disabled={!canAdd}
              onPress={() => { onAdd(value); setQty(1); }}
            />
          </Row>
        </View>
      </View>
    </Card>
  );
}

const st = StyleSheet.create({
  badge: { position: 'absolute', top: space.md, left: space.md },
  fav: {
    position: 'absolute', top: space.md, right: space.md, width: 36, height: 36, borderRadius: radius.pill,
    backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center',
  },
  body: { flex: 1, padding: space.lg },
  name: { fontFamily: font.display, fontSize: 20, lineHeight: 26, letterSpacing: -0.2, color: color.ink },
  controls: { marginTop: 'auto', paddingTop: space.lg },
});
