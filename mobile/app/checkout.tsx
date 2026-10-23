// Confirmation de commande : vérifier les articles, préciser la table, puis payer.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { DishImage } from '@/components/DishImage';
import { TableRow, TableSheet } from '@/components/TablePicker';
import { Totals } from '@/components/OrderParts';
import { LAST_TABLE, rememberOrder } from '@/components/client/guestOrders';
import { api } from '@/lib/data';
import { money } from '@/lib/format';
import { type CartEntry, totals, unitPrice, useCart, useRestaurant } from '@/lib/session';
import { local } from '@/lib/storage';
import {
  Button, Card, confirmAsync, Divider, Empty, Field, Header, Notice, Row, Screen, Section, Stepper, T, TextLink,
} from '@/ui';
import { color, radius, space } from '@/theme';

const backToMenu = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function CheckoutScreen() {
  const cart = useCart();
  const { settings } = useRestaurant();
  const [table, setTable] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const c = settings.currency;

  // Dernière table utilisée, ou table détectée via le QR de table (deep link).
  useEffect(() => {
    local.get<number | null>(LAST_TABLE, null).then((n) => setTable((t) => t ?? n));
  }, []);

  const t = totals(cart.subtotal, settings.vatRate);

  const changeQty = async (e: CartEntry, v: number) => {
    setError(null);
    if (v > 0) { cart.set(e.item, v); return; }
    if (await confirmAsync('Retirer ce plat ?', e.item.name, 'Retirer', true)) cart.remove(e.item.id);
  };

  const chooseTable = (n: number) => {
    setTable(n);
    local.set(LAST_TABLE, n).catch(() => {});
  };

  const submit = async () => {
    if (!table || cart.count === 0) return;
    setBusy(true);
    setError(null);
    try {
      const order = await api.createOrder({ items: cart.lines(), tableNumber: table, note: note.trim() || undefined });
      await rememberOrder(order).catch(() => {});
      router.replace(`/pay/${order.code}`);
      cart.clear();
    } catch (e) {
      // Ex. 409 stock insuffisant : le panier est conservé pour être ajusté.
      setError(e instanceof Error ? e.message : "La commande n'a pas pu être créée.");
      setBusy(false);
    }
  };

  if (cart.count === 0) {
    return (
      <Screen>
        <Header back title="Votre commande" />
        <Empty
          icon="book-open"
          title="Votre commande est vide"
          message="Parcourez le menu et ajoutez les plats de votre choix."
          action={<Button title="Voir le menu" full={false} onPress={backToMenu} />}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <View style={{ gap: space.md }}>
          {error ? <Notice tone="danger" title="Commande non créée" message={error} /> : null}
          <Button size="lg" title={`Payer ${money(t.total, c)}`} disabled={!table} loading={busy} onPress={submit} />
          {!table ? <T variant="caption" align="center">Précisez votre table pour continuer.</T> : null}
        </View>
      }
    >
      <Header
        back
        eyebrow={`${cart.count} article${cart.count > 1 ? 's' : ''}`}
        title="Votre commande"
        subtitle="Vérifiez votre sélection avant de payer."
      />

      <Section>
        <Card>
          {cart.entries.map((e, i) => (
            <View key={e.item.id}>
              {i > 0 ? <Divider /> : null}
              <Row gap={space.lg} style={{ alignItems: 'flex-start' }}>
                <DishImage uri={e.item.imageUrl} name={e.item.name} size={64} radius={radius.md} />
                <View style={{ flex: 1, gap: space.md }}>
                  <View>
                    <T variant="bodyStrong" numberOfLines={2}>{e.item.name}</T>
                    <T variant="small">{money(unitPrice(e.item), c)} l'unité</T>
                  </View>
                  <Stepper
                    size="sm"
                    value={e.quantity}
                    min={0}
                    max={Math.min(Math.max(e.item.stock, e.quantity), 99)}
                    onChange={(v) => { changeQty(e, v); }}
                  />
                </View>
                <T variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                  {money(e.quantity * unitPrice(e.item), c)}
                </T>
              </Row>
            </View>
          ))}
        </Card>
        <View style={{ marginTop: space.lg }}>
          <TextLink title="Ajouter d'autres plats" icon="plus" onPress={backToMenu} />
        </View>
      </Section>

      <Section title="Préciser ma table">
        <TableRow number={table} onEdit={() => setPicking(true)} />
        {!table ? (
          <T variant="caption" color={color.accent} style={{ marginTop: space.sm }}>
            Indiquez où vous êtes assis : l'équipe saura où servir votre commande.
          </T>
        ) : null}
      </Section>

      <Section title="Note pour la cuisine">
        <Field
          placeholder="Une précision pour la cuisine ? Ex. « Poulet bien cuit »"
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={200}
          style={{ marginBottom: 0 }}
        />
      </Section>

      <Section title="Total">
        <Totals subtotal={t.subtotal} vat={t.vat} vatRate={settings.vatRate} total={t.total} />
      </Section>

      <TableSheet visible={picking} onClose={() => setPicking(false)} initial={table} onConfirm={chooseTable} />
    </Screen>
  );
}
