import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { methodLabel, money } from '@/lib/format';
import { totals, unitPrice, useCartState, useRestaurant } from '@/lib/session';
import { useQuery } from '@/lib/useQuery';
import type { Order } from '@/lib/types';
import {
  alertError, Button, Card, Divider, ErrorView, Field, Header, IconButton, Loading, Row, Screen, Section, T, tap, TextLink, useToast,
} from '@/ui';
import { color, font, radius, space } from '@/theme';
import { TableRow, TableSheet } from '@/components/TablePicker';
import { Totals } from '@/components/OrderParts';
import { MenuPicker } from '@/components/staff/MenuPicker';
import { AssistedPayment, AssistMethod, checkCash } from '@/components/staff/AssistedPayment';
import { notify } from '@/components/staff/feedback';

const WIDE = 900;

type Done = { order: Order; change: number | null; method: AssistMethod };

export default function NewAssistedOrder() {
  const { settings } = useRestaurant();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const cart = useCartState();
  const menu = useQuery(() => api.menu());

  const [table, setTable] = useState<number | null>(null);
  const [tableOpen, setTableOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [method, setMethod] = useState<AssistMethod>(settings.paymentMethods.cash || !settings.paymentMethods.other ? 'cash' : 'other');
  const [received, setReceived] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const t = totals(cart.subtotal, settings.vatRate);
  const cash = checkCash(t.total, method, received, settings.currency);
  const missing = cart.count === 0 ? 'Ajoutez au moins un article.' : !table ? 'Indiquez la table à servir.' : cash.error;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/waiter'));

  const reset = () => {
    cart.clear();
    setTable(null);
    setName(''); setPhone(''); setNote(''); setCustomerOpen(false);
    setReceived('');
    setDone(null);
    menu.reload();
  };

  const submit = async () => {
    if (missing || !table) return;
    setSubmitting(true);
    try {
      const order = await api.createAssistedOrder({
        items: cart.lines(),
        tableNumber: table,
        customerName: name.trim() || undefined,
        customerPhone: phone.trim() || undefined,
        note: note.trim() || undefined,
        payment: { method, amountReceived: method === 'cash' ? cash.amountReceived : undefined },
      });
      notify('success');
      setDone({ order, change: method === 'cash' ? cash.change : null, method });
    } catch (e) {
      notify('error');
      alertError(e);
      menu.reload(); // stock / disponibilités ont pu changer
    } finally {
      setSubmitting(false);
    }
  };

  if (done) return <Success done={done} onNew={reset} />;

  const header = (
    <Header
      back
      onBack={back}
      eyebrow="Commande assistée"
      title="Nouvelle commande"
      right={cart.count ? <TextLink title="Vider" onPress={() => { cart.clear(); toast('Panier vidé', 'info'); }} /> : undefined}
    />
  );

  const menuBlock = (
    <Section title="Articles">
      {menu.loading && !menu.data ? <Loading label="Chargement du menu…" />
        : menu.error && !menu.data ? <ErrorView message={menu.error} onRetry={menu.refresh} />
        : menu.data ? <MenuPicker categories={menu.data.categories} items={menu.data.items} cart={cart} />
        : null}
    </Section>
  );

  const confirmButton = (
    <View>
      {missing ? <T variant="caption" align="center" style={{ marginBottom: space.sm }}>{missing}</T> : null}
      <Button
        title={`Confirmer le paiement · ${money(t.total, settings.currency)}`}
        size="lg"
        icon="check"
        disabled={!!missing}
        loading={submitting}
        onPress={submit}
      />
    </View>
  );

  const recapBlock = (
    <View>
      {cart.count > 0 ? (
        <Section title={`Récapitulatif · ${cart.count} article${cart.count > 1 ? 's' : ''}`}>
          <View style={{ gap: space.sm }}>
            {cart.entries.map((e) => (
              <Row key={e.item.id} style={{ justifyContent: 'space-between' }}>
                <T variant="body" style={{ flex: 1 }} numberOfLines={1}>{e.quantity} × {e.item.name}</T>
                <T variant="body" style={{ fontVariant: ['tabular-nums'] }}>{money(e.quantity * unitPrice(e.item), settings.currency)}</T>
              </Row>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title="Servir à">
        <TableRow number={table} onEdit={() => setTableOpen(true)} />
      </Section>

      <Section title="Client">
        <Card padded={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: customerOpen }}
            onPress={() => { tap(); setCustomerOpen((v) => !v); }}
            style={({ pressed }) => [st.collapse, pressed && { opacity: 0.8 }]}
          >
            <View style={st.collapseIcon}><Feather name="user" size={16} color={color.inkSoft} /></View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{name.trim() || 'Client non enregistré'}</T>
              <T variant="caption">{customerOpen ? 'Facultatif' : 'Ajouter un nom, un téléphone ou une note'}</T>
            </View>
            <Feather name={customerOpen ? 'chevron-up' : 'chevron-down'} size={18} color={color.muted} />
          </Pressable>
          {customerOpen ? (
            <View style={{ paddingHorizontal: space.lg }}>
              <Field label="Nom" value={name} onChangeText={setName} placeholder="Facultatif" autoCapitalize="words" />
              <Field label="Téléphone" value={phone} onChangeText={setPhone} placeholder="Facultatif" keyboardType="phone-pad" />
              <Field label="Note pour la cuisine" value={note} onChangeText={setNote} placeholder="Ex. poulet bien cuit" multiline />
            </View>
          ) : null}
        </Card>
      </Section>

      <Section title="Paiement">
        <Card style={{ marginBottom: space.xl }}>
          <Totals subtotal={t.subtotal} vat={t.vat} vatRate={settings.vatRate} total={t.total} />
        </Card>
        <AssistedPayment total={t.total} method={method} onMethod={setMethod} received={received} onReceived={setReceived} />
      </Section>
    </View>
  );

  const tableSheet = (
    <TableSheet
      visible={tableOpen}
      onClose={() => setTableOpen(false)}
      initial={table}
      title="Servir à"
      onConfirm={(n) => setTable(n)}
    />
  );

  if (wide) {
    return (
      <Screen scroll={false} wide contentStyle={{ maxWidth: 1240 }}>
        {header}
        <Row gap={space.xxl} style={{ flex: 1, alignItems: 'stretch' }}>
          <ScrollView style={{ flex: 1.3 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {menuBlock}
          </ScrollView>
          <View style={st.till}>
            <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {recapBlock}
            </ScrollView>
            <View style={{ paddingTop: space.md, paddingBottom: space.lg }}>{confirmButton}</View>
          </View>
        </Row>
        {tableSheet}
      </Screen>
    );
  }

  return (
    <Screen footer={confirmButton}>
      {header}
      {menuBlock}
      <Divider style={{ marginTop: 0, marginBottom: space.xl }} />
      {recapBlock}
      {tableSheet}
    </Screen>
  );
}

function Success({ done, onNew }: { done: Done; onNew: () => void }) {
  const { settings } = useRestaurant();
  const { order, change, method } = done;
  return (
    <Screen contentStyle={{ maxWidth: 480, flexGrow: 1, justifyContent: 'center' }}>
      <View style={{ alignItems: 'center', paddingVertical: space.xxl }}>
        <View style={st.check}><Feather name="check" size={30} color={color.success} /></View>
        <T variant="label">Paiement reçu · {methodLabel[method]}</T>
        <T variant="display" style={{ marginTop: space.sm }}>Commande créée</T>
        <T style={st.bigNumber}>#{order.number}</T>
        <T variant="title" color={color.inkSoft}>Table {order.tableNumber}</T>
        <T variant="small" style={{ marginTop: space.sm }}>Total {money(order.total, settings.currency)} · envoyée en cuisine</T>
      </View>

      {change != null ? (
        <Card tone={change > 0 ? 'ink' : 'alt'} style={{ alignItems: 'center', marginBottom: space.xl }}>
          <T variant="label" color={change > 0 ? color.onInk : undefined}>Monnaie à rendre</T>
          <T style={[st.bigNumber, { marginVertical: space.xs }]} color={change > 0 ? color.onInk : color.ink}>
            {money(change, settings.currency)}
          </T>
        </Card>
      ) : null}

      <View style={{ gap: space.md }}>
        <Button title="Nouvelle commande" icon="plus" size="lg" onPress={onNew} />
        <Button title="Retour au tableau de bord" variant="secondary" size="lg" onPress={() => router.replace('/waiter')} />
        <View style={{ alignItems: 'center', marginTop: space.md }}>
          <TextLink title="Voir la commande" icon="arrow-right" onPress={() => router.replace(`/waiter/order/${order.id}`)} />
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  till: {
    flex: 1, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: color.line, paddingLeft: space.xxl,
  },
  collapse: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, minHeight: 64 },
  collapseIcon: {
    width: 36, height: 36, borderRadius: radius.pill, backgroundColor: color.surfaceAlt, alignItems: 'center', justifyContent: 'center',
  },
  check: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: color.successSoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: space.xl,
  },
  bigNumber: { fontFamily: font.display, fontSize: 56, lineHeight: 64, letterSpacing: -1.5, color: color.ink, fontVariant: ['tabular-nums'] },
});
