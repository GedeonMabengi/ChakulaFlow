// Briques communes du détail de commande (client / serveur / admin).
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { money, time } from '../lib/format';
import { orderQrPayload } from '../lib/qr';
import { useRestaurant } from '../lib/session';
import type { Order, OrderEvent, OrderItem } from '../lib/types';
import { Button, Divider, KeyValue, Pill, Sheet, T } from '../ui';
import { color, radius, space } from '../theme';
import { DishImage } from './DishImage';

/** Lignes d'articles : « 2 × 10 $ = 20 $ ». */
export function OrderLines({ items, images = false, prices = true }: { items: OrderItem[]; images?: boolean; prices?: boolean }) {
  const { settings } = useRestaurant();
  return (
    <View style={{ gap: space.md }}>
      {items.map((it) => (
        <View key={it.id} style={st.line}>
          {images ? <DishImage uri={it.imageUrl} name={it.name} size={52} radius={radius.sm} /> : (
            <View style={st.qty}><T variant="bodyStrong">{it.quantity}×</T></View>
          )}
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{it.name}</T>
            {prices ? (
              <T variant="small">{it.quantity} × {money(it.unitPrice, settings.currency)}</T>
            ) : null}
            {it.issue ? <View style={{ marginTop: 4 }}><Pill label={it.issue} fg={color.danger} bg={color.dangerSoft} icon="alert-triangle" size="sm" /></View> : null}
          </View>
          {prices ? <T variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>{money(it.total, settings.currency)}</T> : null}
        </View>
      ))}
    </View>
  );
}

/** Sous-total / TVA / remise / total. */
export function Totals({ subtotal, vat, vatRate, discount = 0, total }: {
  subtotal: number; vat: number; vatRate: number; discount?: number; total: number;
}) {
  const { settings } = useRestaurant();
  const c = settings.currency;
  return (
    <View>
      <KeyValue label="Sous-total" value={money(subtotal, c)} />
      <KeyValue label={`TVA ${Math.round(vatRate * 100)} %`} value={money(vat, c)} />
      {discount > 0 ? <KeyValue label="Réduction" value={`− ${money(discount, c)}`} /> : null}
      <Divider style={{ marginVertical: space.md }} />
      <KeyValue label="Total" value={money(total, c)} strong />
    </View>
  );
}

const STEPS = [
  { key: 'paid', label: 'Paiement confirmé', at: (o: Order) => o.paidAt },
  { key: 'received', label: 'Commande reçue', at: (o: Order) => o.paidAt },
  { key: 'preparing', label: 'En préparation', at: (o: Order) => o.startedAt },
  { key: 'ready', label: 'Commande prête', at: (o: Order) => o.readyAt },
  { key: 'served', label: 'Servie', at: (o: Order) => o.servedAt },
] as const;

/** Progression client : ✓ fait, ● en cours, ○ à venir. */
export function OrderProgress({ order }: { order: Order }) {
  if (order.status === 'cancelled') {
    return <Pill label="Commande annulée" fg={color.danger} bg={color.dangerSoft} icon="x" />;
  }
  const doneIdx = STEPS.reduce((acc, s, i) => (s.at(order) ? i : acc), -1);
  return (
    <View>
      {STEPS.map((s, i) => {
        const done = i <= doneIdx;
        const current = i === doneIdx + 1 && order.status !== 'pending_payment';
        const last = i === STEPS.length - 1;
        const at = s.at(order);
        return (
          <View key={s.key} style={st.step}>
            <View style={{ alignItems: 'center' }}>
              <View style={[st.dot, done && st.dotDone, current && st.dotCurrent]}>
                {done ? <Feather name="check" size={12} color={color.onInk} /> : null}
              </View>
              {!last ? <View style={[st.rail, done && i < doneIdx && { backgroundColor: color.ink }]} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : space.lg, flexDirection: 'row', justifyContent: 'space-between' }}>
              <T variant={current ? 'bodyStrong' : 'body'} color={done || current ? color.ink : color.muted}>
                {s.label}{current ? '…' : ''}
              </T>
              {done && at ? <T variant="caption">{time(at)}</T> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Historique horodaté (admin / serveur). */
export function EventLog({ events }: { events: OrderEvent[] }) {
  return (
    <View style={{ gap: space.sm }}>
      {events.map((e) => (
        <View key={e.id} style={{ flexDirection: 'row', gap: space.lg }}>
          <T variant="caption" style={{ width: 44, fontVariant: ['tabular-nums'], paddingTop: 2 }}>{time(e.at)}</T>
          <View style={{ flex: 1 }}>
            <T variant="body">{e.label}</T>
            {e.userName ? <T variant="caption">par {e.userName}</T> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** QR de commande : modale, avec bascule plein écran (luminosité maximale côté contraste). */
export function OrderQRModal({ order, visible, onClose }: { order: Order; visible: boolean; onClose: () => void }) {
  const { settings } = useRestaurant();
  const [full, setFull] = useState(false);
  const payload = orderQrPayload(order.code, settings.restaurantId);

  if (full) {
    return (
      <Modal visible={visible} animationType="fade" onRequestClose={() => setFull(false)} statusBarTranslucent>
        <Pressable style={st.full} onPress={() => setFull(false)} accessibilityLabel="Quitter le plein écran">
          <SafeAreaView style={{ alignItems: 'center' }}>
            <QRCode value={payload} size={300} color={color.ink} backgroundColor="#FFFFFF" />
            <T variant="display" style={{ marginTop: space.xxl }}>Commande #{order.number}</T>
            <T variant="title" color={color.inkSoft}>Table {order.tableNumber}</T>
            <T variant="caption" style={{ marginTop: space.xl }}>Touchez pour fermer</T>
          </SafeAreaView>
        </Pressable>
      </Modal>
    );
  }

  return (
    <Sheet visible={visible} onClose={() => { setFull(false); onClose(); }} title="Mon QR de commande">
      <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
        <View style={st.qrBox}>
          <QRCode value={payload} size={220} color={color.ink} backgroundColor="#FFFFFF" />
        </View>
        <T variant="title" style={{ marginTop: space.xl }}>Commande #{order.number}</T>
        <T variant="body" color={color.inkSoft}>Table {order.tableNumber}</T>
        <T variant="small" align="center" style={{ marginTop: space.lg, maxWidth: 300 }}>
          Présentez ce code au serveur lorsqu'il apporte votre commande.
        </T>
      </View>
      <Button title="Plein écran" icon="maximize" variant="secondary" onPress={() => setFull(true)} />
    </Sheet>
  );
}

/** Carte résumé d'une commande dans une liste. */
export function OrderSummaryLine({ order }: { order: Order }) {
  const text = order.items.map((i) => `${i.quantity} × ${i.name}`).join(' · ');
  return <T variant="small" numberOfLines={2}>{text}</T>;
}

const st = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  qty: {
    width: 40, height: 40, borderRadius: radius.sm, backgroundColor: color.surfaceAlt,
    alignItems: 'center', justifyContent: 'center',
  },
  step: { flexDirection: 'row', gap: space.md },
  dot: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: color.lineStrong,
    backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center',
  },
  dotDone: { backgroundColor: color.ink, borderColor: color.ink },
  dotCurrent: { borderColor: color.accent, borderWidth: 6 },
  rail: { width: 1.5, flex: 1, minHeight: 18, backgroundColor: color.lineStrong, marginVertical: 2 },
  qrBox: { padding: space.lg, backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1, borderColor: color.line },
  full: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
