// Détails d'une commande (invité ou connecté, par code secret) : suivi, QR, table, articles, paiement, facture.
import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { OrderLines, OrderProgress, OrderQRModal, Totals } from '@/components/OrderParts';
import { TableRow, TableSheet } from '@/components/TablePicker';
import { LAST_TABLE } from '@/components/client/guestOrders';
import { api, useOrderByCode } from '@/lib/data';
import { date, methodLabel, orderNo, time } from '@/lib/format';
import { downloadInvoice } from '@/lib/invoice';
import { local } from '@/lib/storage';
import {
  alertError, Button, Card, Empty, Header, KeyValue, Loading, Notice, Screen, Section, StatusPill, T, useToast,
} from '@/ui';
import { space } from '@/theme';

export default function OrderScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const toast = useToast();
  // Réactif : le suivi avance dès que la cuisine ou le serveur font évoluer la commande.
  const q = useOrderByCode(code ?? '');
  const [qrOpen, setQrOpen] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const o = q.data;

  if (!o) {
    if (q.loading) return <Screen><Header back title="Commande" /><Loading /></Screen>;
    return (
      <Screen>
        <Header back title="Commande" />
        <Empty
          icon="search"
          title={q.error ?? 'Commande introuvable.'}
          message="Vérifiez le code de votre commande ou réessayez le chargement."
          action={<Button title="Réessayer" full={false} onPress={q.refresh} />}
        />
      </Screen>
    );
  }

  const open = o.status !== 'served' && o.status !== 'cancelled';
  const pay = o.payment;

  const changeTable = async (n: number) => {
    try {
      await api.changeTableByCode(o.code, n);
      local.set(LAST_TABLE, n).catch(() => {});
      toast('Table mise à jour — le serveur est informé');
    } catch (e) {
      alertError(e);
    }
  };

  const invoice = async () => {
    setDownloading(true);
    try {
      await downloadInvoice(await api.invoiceByCode(o.code));
    } catch (e) {
      alertError(e);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Screen>
      <Header back eyebrow={`${date(o.createdAt)} · ${time(o.createdAt)}`} title={`Commande ${orderNo(o.number)}`} />

      <View style={{ marginTop: -space.md, marginBottom: space.xl }}>
        <StatusPill status={o.status} />
      </View>

      {o.status === 'pending_payment' ? (
        <View style={{ marginBottom: space.xl }}>
          <Notice
            tone="warning"
            title="Paiement en attente"
            message="Votre commande sera transmise à la cuisine dès la confirmation du paiement."
            action={<Button title="Finaliser le paiement" size="sm" full={false} onPress={() => router.push(`/pay/${o.code}`)} />}
          />
        </View>
      ) : null}

      {o.status === 'cancelled' ? (
        <View style={{ marginBottom: space.xl }}>
          <Notice
            tone="danger"
            title="Commande annulée"
            message={pay?.status === 'refunded' ? 'Votre paiement a été remboursé.' : undefined}
          />
        </View>
      ) : null}

      <View style={{ marginBottom: space.lg }}>
        <TableRow number={o.tableNumber} label="Table" onEdit={open ? () => setTableOpen(true) : undefined} />
      </View>

      {o.status !== 'cancelled' ? (
        <Button
          title="Afficher le QR Code"
          icon="grid"
          size="lg"
          onPress={() => setQrOpen(true)}
          style={{ marginBottom: space.xxl }}
        />
      ) : null}

      <Section title="Suivi">
        <Card><OrderProgress order={o} /></Card>
      </Section>

      <Section title="Articles">
        <OrderLines items={o.items} images />
        {o.note ? (
          <Card tone="alt" style={{ marginTop: space.lg }}>
            <T variant="caption">Note pour la cuisine</T>
            <T variant="body" style={{ marginTop: 2 }}>{o.note}</T>
          </Card>
        ) : null}
      </Section>

      <Section title="Paiement">
        <Totals subtotal={o.subtotal} vat={o.vat} vatRate={o.vatRate} discount={o.discount} total={o.total} />
        <View style={{ marginTop: space.md }}>
          <KeyValue
            label="Paiement"
            value={o.paidAt ? (pay?.status === 'refunded' ? 'Remboursé' : 'Confirmé') : 'En attente'}
          />
          {pay ? <KeyValue label="Méthode" value={methodLabel[pay.method]} /> : null}
          {pay?.reference ? <KeyValue label="Transaction" value={pay.reference} /> : null}
        </View>
      </Section>

      {o.paidAt ? (
        <Button
          title="Télécharger la facture"
          icon="download"
          variant="secondary"
          loading={downloading}
          onPress={invoice}
        />
      ) : null}

      <OrderQRModal order={o} visible={qrOpen} onClose={() => setQrOpen(false)} />
      <TableSheet
        visible={tableOpen}
        onClose={() => setTableOpen(false)}
        initial={o.tableNumber}
        title="Changer de table"
        onConfirm={changeTable}
      />
    </Screen>
  );
}
