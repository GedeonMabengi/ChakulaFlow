import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api, ApiError, useMenu, useOrder } from '@/lib/data';
import { methodLabel, money } from '@/lib/format';
import { totals, useCartState, useRestaurant } from '@/lib/session';
import type { Order } from '@/lib/types';
import {
  alertError, Button, Card, confirmAsync, ErrorView, Field, Header, KeyValue, Notice, PaymentPill, Pill, Row,
  Screen, Section, Sheet, StatusPill, T, useToast,
} from '@/ui';
import { color, space } from '@/theme';
import { EventLog, OrderLines, Totals } from '@/components/OrderParts';
import { TableRow, TableSheet } from '@/components/TablePicker';
import { useNow } from '@/components/Staff';
import { MenuPicker } from '@/components/staff/MenuPicker';
import { AssistedPayment, AssistMethod, checkCash } from '@/components/staff/AssistedPayment';
import { notify } from '@/components/staff/feedback';
import { recentTableChange } from '@/components/staff/waiterUtils';

const back = () => (router.canGoBack() ? router.back() : router.replace('/waiter'));

export default function WaiterOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useOrder(Number(id));
  const toast = useToast();
  const now = useNow();
  const [tableOpen, setTableOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [serving, setServing] = useState(false);

  const o = q.data;
  if (!o) {
    return (
      <Screen>
        <Header back onBack={back} title="Commande" />
        <ErrorView message={q.error ?? 'Commande introuvable.'} />
      </Screen>
    );
  }

  const open = o.status !== 'served' && o.status !== 'cancelled';
  const canAdd = open && o.status !== 'pending_payment';
  const issues = o.items.filter((i) => i.issue);
  const change = recentTableChange(o, now);

  const serve = async () => {
    const ok = await confirmAsync(`Confirmer le service de la commande #${o.number} ?`, `Table ${o.tableNumber}`, 'Servir');
    if (!ok) return;
    setServing(true);
    try {
      await api.serveOrder(o.id);
      notify('success');
      toast(`Commande #${o.number} servie`);
    } catch (e) {
      notify('error');
      alertError(e);
    } finally {
      setServing(false);
    }
  };

  const moveTo = async (n: number) => {
    try {
      await api.changeTable(o.id, n);
      toast(`Commande #${o.number} → Table ${n}`);
    } catch (e) {
      alertError(e);
    }
  };

  return (
    <Screen>
      <Header back onBack={back} eyebrow="Commande" title={`#${o.number}`} right={<StatusPill status={o.status} />} />

      {issues.length ? (
        <View style={{ marginBottom: space.xl }}>
          <Notice
            tone="danger"
            title="Problème signalé par la cuisine"
            message={issues.map((i) => `${i.name} : ${i.issue}`).join('\n')}
          />
        </View>
      ) : null}

      <Section title="Table">
        <TableRow number={o.tableNumber} label="Servir à" onEdit={open ? () => setTableOpen(true) : undefined} />
        {change ? (
          <View style={{ marginTop: space.sm }}>
            <Pill label={change} icon="map-pin" fg={color.accent} bg={color.accentSoft} />
          </View>
        ) : null}
      </Section>

      <Section title="Client">
        <Card>
          <KeyValue label="Client" value={o.customerName ?? 'Non enregistré'} />
          {o.customerPhone ? <KeyValue label="Téléphone" value={o.customerPhone} /> : null}
          <KeyValue
            label="Source"
            value={o.source === 'assisted' ? `Assistée${o.waiterName ? ` · ${o.waiterName}` : ''}` : 'Client (application)'}
          />
          {o.note ? <KeyValue label="Note" value={o.note} /> : null}
        </Card>
      </Section>

      <Section title={`Articles · ${o.items.reduce((n, i) => n + i.quantity, 0)}`}>
        <OrderLines items={o.items} />
        <Card tone="alt" style={{ marginTop: space.lg }}>
          <Totals subtotal={o.subtotal} vat={o.vat} vatRate={o.vatRate} discount={o.discount} total={o.total} />
        </Card>
      </Section>

      <Section title="Paiement">
        <Card>
          {o.payment ? (
            <KeyValue
              label={methodLabel[o.payment.method]}
              value={<PaymentPill status={o.payment.status} />}
            />
          ) : (
            <KeyValue label="Paiement" value={<Pill label="Non payée" fg={color.warning} bg={color.warningSoft} />} />
          )}
        </Card>
      </Section>

      <View style={{ gap: space.md, marginBottom: space.xl }}>
        {o.status === 'ready' ? (
          <Button title="Marquer comme servie" icon="check" size="lg" loading={serving} onPress={serve} />
        ) : null}
        {canAdd ? (
          <Button title="Ajouter des articles" icon="plus" variant="secondary" size="lg" onPress={() => setAddOpen(true)} />
        ) : null}
        {open ? (
          <Button title="Annuler la commande" icon="x" variant="danger" onPress={() => setCancelOpen(true)} />
        ) : null}
      </View>

      <Section title="Historique">
        <EventLog events={o.events} />
      </Section>

      <TableSheet
        visible={tableOpen}
        onClose={() => setTableOpen(false)}
        initial={o.tableNumber}
        title="Changer de table"
        description="Le client a changé de place : la commande et son QR restent les mêmes."
        onConfirm={moveTo}
      />
      <AddItemsSheet order={o} visible={addOpen} onClose={() => setAddOpen(false)} />
      <CancelSheet order={o} visible={cancelOpen} onClose={() => setCancelOpen(false)} />
    </Screen>
  );
}

function AddItemsSheet({ order, visible, onClose }: { order: Order; visible: boolean; onClose: () => void }) {
  const { settings } = useRestaurant();
  const toast = useToast();
  const menu = useMenu();
  const cart = useCartState();
  const [method, setMethod] = useState<AssistMethod>(settings.paymentMethods.cash || !settings.paymentMethods.other ? 'cash' : 'other');
  const [received, setReceived] = useState('');
  const [busy, setBusy] = useState(false);

  // Même calcul que le moteur : nouveau total recalculé − total déjà payé.
  const sub = order.subtotal + cart.subtotal;
  const extra = cart.count ? totals(sub, order.vatRate).total - order.discount - order.total : 0;
  const cash = checkCash(extra, method, received, settings.currency);
  const missing = cart.count === 0 ? 'Ajoutez au moins un article.' : cash.error;

  const close = () => { cart.clear(); setReceived(''); onClose(); };

  const submit = async () => {
    if (missing) return;
    setBusy(true);
    try {
      await api.addOrderItems(order.id, {
        items: cart.lines(),
        payment: { method, amountReceived: method === 'cash' ? cash.amountReceived : undefined },
      });
      notify('success');
      toast(cash.change ? `Articles ajoutés · monnaie ${money(cash.change, settings.currency)}` : 'Articles ajoutés');
      close();
    } catch (e) {
      notify('error');
      alertError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title="Ajouter des articles"
      footer={
        <View>
          {missing ? <T variant="caption" align="center" style={{ marginBottom: space.sm }}>{missing}</T> : null}
          <Button
            title={`Encaisser le supplément · ${money(extra, settings.currency)}`}
            size="lg"
            icon="check"
            disabled={!!missing}
            loading={busy}
            onPress={submit}
          />
        </View>
      }
    >
      {order.status === 'ready' ? (
        <View style={{ marginBottom: space.lg }}>
          <Notice tone="info" title="La commande repassera en préparation" message="Les nouveaux articles partent en cuisine." />
        </View>
      ) : null}
      {menu.data ? <MenuPicker categories={menu.data.categories} items={menu.data.items} cart={cart} /> : (
        <ErrorView message={menu.error ?? 'Menu indisponible.'} />
      )}
      {cart.count ? (
        <View style={{ marginTop: space.xl }}>
          <KeyValue label="Supplément TTC" value={money(extra, settings.currency)} strong />
          <View style={{ marginTop: space.lg }}>
            <AssistedPayment total={extra} method={method} onMethod={setMethod} received={received} onReceived={setReceived} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

function CancelSheet({ order, visible, onClose }: { order: Order; visible: boolean; onClose: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);

  const close = () => { setReason(''); setError(null); onClose(); };

  const submit = async () => {
    if (!reason.trim()) { setError({ title: "Indiquez la raison de l'annulation.", message: '' }); return; }
    setBusy(true);
    setError(null);
    try {
      await api.cancelOrder(order.id, reason.trim());
      notify('warning');
      toast(`Commande #${order.number} annulée`, 'info');
      close();
    } catch (e) {
      notify('error');
      const msg = e instanceof Error ? e.message : 'Annulation impossible.';
      setError(e instanceof ApiError && e.status === 403
        ? { title: 'Action réservée à l’administrateur', message: msg }
        : { title: msg, message: '' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={`Annuler #${order.number}`}
      footer={<Button title="Confirmer l'annulation" variant="danger" size="lg" loading={busy} onPress={submit} />}
    >
      <T variant="small" style={{ marginBottom: space.lg }}>
        Le stock est remis et le paiement remboursé si la commande était payée.
      </T>
      {error ? (
        <View style={{ marginBottom: space.lg }}>
          <Notice tone="danger" title={error.title} message={error.message || undefined} />
        </View>
      ) : null}
      <Row wrap gap={space.sm} style={{ marginBottom: space.lg }}>
        {['Client parti', 'Erreur de saisie', 'Article indisponible'].map((r) => (
          <Button key={r} title={r} variant="secondary" size="sm" full={false} onPress={() => setReason(r)} />
        ))}
      </Row>
      <Field label="Raison" value={reason} onChangeText={setReason} placeholder="Ex. le client a changé d'avis" multiline />
    </Sheet>
  );
}
