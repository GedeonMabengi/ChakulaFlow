// Détails d'une commande : vue complète et historique, actions admin (table, service, annulation, facture).
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api, useOrder } from '@/lib/data';
import { date, methodLabel, money, orderNo, statusLabel, tableNo, time } from '@/lib/format';
import { downloadInvoice } from '@/lib/invoice';
import { useRestaurant } from '@/lib/session';
import type { Order } from '@/lib/types';
import {
  Button, Chips, confirmAsync, Field, KeyValue, Notice, PaymentPill, Sheet, StatusPill, T, useToast,
} from '@/ui';
import { color, font, space } from '@/theme';
import { EventLog, OrderLines, Totals } from '@/components/OrderParts';
import { TablePicker } from '@/components/TablePicker';
import { AdminPage, Grid, Panel, providerLabel, QueryState, sourceLabel } from '@/components/admin/AdminPage';
import { attempt } from '@/components/admin/Controls';

const REASONS = ['Client parti', 'Erreur de saisie', 'Article indisponible', 'Demande du client'];

export default function AdminOrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useOrder(Number(id));
  const o = q.data;

  return (
    <AdminPage
      back="/admin/orders"
      eyebrow={o ? `${date(o.createdAt)} · ${time(o.createdAt)}` : 'Commande'}
      title={o ? `Commande ${orderNo(o.number)}` : 'Commande'}
      subtitle={o ? `${tableNo(o.tableNumber)} · ${sourceLabel[o.source]}` : undefined}
      actions={o ? <StatusPill status={o.status} /> : undefined}
    >
      <QueryState q={q}>{(order) => <Detail o={order} />}</QueryState>
    </AdminPage>
  );
}

function Detail({ o }: { o: Order }) {
  const { settings } = useRestaurant();
  const toast = useToast();
  const cur = settings.currency;
  const [tableOpen, setTableOpen] = useState(false);
  const [table, setTable] = useState<number | null>(o.tableNumber);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'table' | 'serve' | 'cancel' | 'invoice' | null>(null);

  const closed = o.status === 'served' || o.status === 'cancelled';
  const pay = o.payment;

  const run = async (kind: NonNullable<typeof busy>, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(kind);
    const r = await attempt(async () => { await fn(); return true; });
    setBusy(null);
    if (r && ok) toast(ok);
    return !!r;
  };

  const changeTable = async () => {
    if (!table || table === o.tableNumber) return;
    if (await run('table', () => api.changeTable(o.id, table), `Commande déplacée à la table ${table}`)) setTableOpen(false);
  };

  const serve = async () => {
    if (!(await confirmAsync('Marquer comme servie ?', `Commande ${orderNo(o.number)} · ${tableNo(o.tableNumber)}`, 'Servie'))) return;
    await run('serve', () => api.serveOrder(o.id), 'Commande servie');
  };

  const cancel = async () => {
    const why = reason.trim();
    if (!why) return;
    const refund = o.paidAt ? ' Le paiement sera remboursé et le stock remis.' : '';
    if (!(await confirmAsync('Annuler la commande ?', `Raison : ${why}.${refund}`, 'Annuler la commande', true))) return;
    if (await run('cancel', () => api.cancelOrder(o.id, why), 'Commande annulée')) setCancelOpen(false);
  };

  const invoice = () => run('invoice', async () => {
    const list = await api.invoices({ q: String(o.number) });
    const inv = list.find((i) => i.orderId === o.id);
    if (!inv) throw new Error('La facture sera disponible après le paiement.');
    await downloadInvoice(await api.invoice(inv.id));
  });

  return (
    <View>
      {o.status === 'ready' ? (
        <View style={{ marginBottom: space.lg }}>
          <Notice tone="success" title="Commande prête" message="Elle attend d'être servie à table." />
        </View>
      ) : null}

      <Grid min={360}>
        <View style={{ gap: space.lg }}>
          <Panel title={`Articles · ${o.items.reduce((n, i) => n + i.quantity, 0)}`}>
            <OrderLines items={o.items} images />
            {o.note ? (
              <View style={{ marginTop: space.lg }}>
                <Notice tone="info" icon="message-square" title="Note" message={o.note} />
              </View>
            ) : null}
            <View style={{ marginTop: space.lg }}>
              <Totals subtotal={o.subtotal} vat={o.vat} vatRate={o.vatRate} discount={o.discount} total={o.total} />
            </View>
          </Panel>

          <Panel title="Historique">
            {o.events.length ? <EventLog events={o.events} /> : <T variant="small">Aucun événement.</T>}
          </Panel>
        </View>

        <View style={{ gap: space.lg }}>
          <Panel title="Informations">
            <KeyValue label="Client" value={o.customerName ?? 'Client invité'} />
            {o.customerPhone ? <KeyValue label="Téléphone" value={o.customerPhone} /> : null}
            <KeyValue label="Table" value={String(o.tableNumber)} />
            <KeyValue label="Serveur" value={o.waiterName ?? '—'} />
            <KeyValue label="Source" value={o.source === 'client' ? 'Client' : 'Assistée par serveur'} />
            <KeyValue label="Statut" value={statusLabel[o.status]} />
          </Panel>

          <Panel title="Paiement">
            {pay ? (
              <View>
                <KeyValue label="Statut" value={<PaymentPill status={pay.status} size="sm" />} />
                <KeyValue label="Moyen" value={methodLabel[pay.method]} />
                <KeyValue label="Prestataire" value={providerLabel[pay.provider]} />
                <KeyValue label="Montant" value={money(pay.amount, cur)} />
                {o.paidAt ? <KeyValue label="Payée à" value={time(o.paidAt)} /> : null}
                {pay.reference ? (
                  <View style={{ marginTop: space.sm }}>
                    <T variant="caption">Référence transaction</T>
                    <Text selectable style={{ fontFamily: font.semibold, fontSize: 14, color: color.ink, marginTop: 2 }}>{pay.reference}</Text>
                  </View>
                ) : null}
              </View>
            ) : <T variant="small">Aucun paiement enregistré : la commande attend son règlement.</T>}
          </Panel>

          <Panel title="Actions">
            <View style={{ gap: space.sm }}>
              {o.status === 'ready' ? (
                <Button title="Marquer comme servie" icon="check" loading={busy === 'serve'} onPress={serve} />
              ) : null}
              {!closed ? (
                <Button title="Changer de table" icon="map-pin" variant="secondary" onPress={() => { setTable(o.tableNumber); setTableOpen(true); }} />
              ) : null}
              {o.paidAt ? (
                <Button title="Télécharger la facture" icon="download" variant="secondary" loading={busy === 'invoice'} onPress={invoice} />
              ) : null}
              {!closed ? (
                <Button title="Annuler la commande" icon="x-circle" variant="danger" onPress={() => { setReason(''); setCancelOpen(true); }} />
              ) : null}
              {closed && !o.paidAt ? <T variant="small">Aucune action disponible.</T> : null}
            </View>
          </Panel>
        </View>
      </Grid>

      <Sheet
        visible={tableOpen}
        onClose={() => setTableOpen(false)}
        title="Changer de table"
        footer={
          <Button
            title={table && table !== o.tableNumber ? `Déplacer vers la table ${table}` : 'Choisissez une table'}
            size="lg"
            disabled={!table || table === o.tableNumber}
            loading={busy === 'table'}
            onPress={changeTable}
          />
        }
      >
        <T variant="small" style={{ marginBottom: space.lg }}>
          Actuellement : {tableNo(o.tableNumber)}. Le changement est tracé dans l'historique et signalé au serveur.
        </T>
        <TablePicker value={table} onChange={setTable} allowScan={false} />
      </Sheet>

      <Sheet
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Annuler la commande"
        footer={
          <Button
            title="Annuler la commande"
            variant="danger"
            size="lg"
            disabled={!reason.trim()}
            loading={busy === 'cancel'}
            onPress={cancel}
          />
        }
      >
        <T variant="small" style={{ marginBottom: space.lg }}>
          {o.paidAt
            ? 'La commande est payée : le paiement sera marqué remboursé et les articles remis en stock.'
            : "La commande n'est pas payée : aucun stock n'a été consommé."}
        </T>
        <Chips<string> value={reason} onChange={setReason} options={REASONS.map((r) => ({ key: r, label: r }))} style={{ marginBottom: space.lg }} />
        <Field label="Raison" value={reason} onChangeText={setReason} placeholder="Indiquez la raison de l'annulation" maxLength={200} />
      </Sheet>
    </View>
  );
}
