// Factures : recherche, période, consultation en feuille, téléchargement / impression.
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { api, useInvoice, useInvoices } from '@/lib/data';
import { date, methodLabel, money, orderNo, shortDate, time } from '@/lib/format';
import { downloadInvoice } from '@/lib/invoice';
import { useRestaurant } from '@/lib/session';
import type { Invoice, InvoiceDoc } from '@/lib/types';
import { Button, Chips, Divider, ErrorView, IconButton, KeyValue, Loading, Row, Sheet, T, TextLink } from '@/ui';
import { space } from '@/theme';
import { OrderLines, Totals } from '@/components/OrderParts';
import { AdminPage, FilterBar, plural, QueryState, SearchField, startOfDayISO, useDebounced } from '@/components/admin/AdminPage';
import { attempt } from '@/components/admin/Controls';
import { Column, DataTable } from '@/components/admin/DataTable';

type Period = 'today' | '7' | '30' | 'all';
const PERIOD_DAYS: Record<Exclude<Period, 'all'>, number> = { today: 0, '7': 6, '30': 29 };

export default function AdminInvoices() {
  const { settings } = useRestaurant();
  const cur = settings.currency;
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const [period, setPeriod] = useState<Period>('7');
  const [selId, setSelId] = useState<number | null>(null);
  const [downloading, setDownloading] = useState<number | null>(null);

  // Borne recalculée au changement de période (minuit local).
  const from = useMemo(() => (period === 'all' ? undefined : startOfDayISO(PERIOD_DAYS[period])), [period]);
  const q = useInvoices({ q: search || undefined, from });
  // Toujours appelé ; sans sélection, l'erreur « introuvable » est ignorée.
  const doc = useInvoice(selId ?? -1);

  const total = (q.data ?? []).reduce((n, i) => n + i.total, 0);

  const download = async (id: number, d?: InvoiceDoc | null) => {
    setDownloading(id);
    await attempt(async () => {
      await downloadInvoice(d ?? (await api.invoice(id)));
    });
    setDownloading(null);
  };

  const columns: Column<Invoice>[] = [
    { key: 'number', label: 'Facture', flex: 1.4, render: (i) => <T variant="bodyStrong" numberOfLines={1}>{i.number}</T> },
    { key: 'order', label: 'Commande', width: 110, render: (i) => orderNo(i.orderNumber) },
    { key: 'date', label: 'Date', width: 140, render: (i) => `${shortDate(i.createdAt)} ${time(i.createdAt)}` },
    { key: 'total', label: 'Total', width: 110, align: 'right', render: (i) => money(i.total, cur) },
    {
      key: 'dl', label: '', width: 60, align: 'right', render: (i) => (
        <IconButton icon="download" label={`Télécharger ${i.number}`} size={36} onPress={() => download(i.id)} />
      ),
    },
  ];

  return (
    <AdminPage
      eyebrow="Finance"
      title="Factures"
      subtitle={q.data ? `${plural(q.data.length, 'facture', 'factures')} · ${money(total, cur)}` : undefined}
    >
      <FilterBar>
        <SearchField value={text} onChange={setText} placeholder="FAC-2026-1054 ou n° de commande" />
      </FilterBar>
      <Chips<Period>
        style={{ marginBottom: space.lg }}
        value={period}
        onChange={setPeriod}
        options={[
          { key: 'today', label: "Aujourd'hui" },
          { key: '7', label: '7 jours' },
          { key: '30', label: '30 jours' },
          { key: 'all', label: 'Tout' },
        ]}
      />

      <QueryState q={q} empty={{ icon: 'file-text', title: 'Aucune facture', message: 'Une facture est générée à chaque paiement confirmé.' }}>
        {(list) => (
          <DataTable
            columns={columns}
            rows={list}
            rowKey={(i) => i.id}
            onPressRow={(i) => setSelId(i.id)}
            rowLabel={(i) => `Consulter ${i.number}`}
          />
        )}
      </QueryState>

      <Sheet
        visible={selId !== null}
        onClose={() => setSelId(null)}
        title={doc.data?.invoice.number ?? 'Facture'}
        footer={doc.data ? (
          <Button
            title="Télécharger"
            icon="download"
            size="lg"
            loading={downloading === doc.data.invoice.id}
            onPress={() => download(doc.data!.invoice.id, doc.data)}
          />
        ) : undefined}
      >
        {selId === null ? null : doc.data ? <InvoiceView d={doc.data} onOpenOrder={(id) => { setSelId(null); router.push(`/admin/orders/${id}`); }} />
          : doc.error ? <ErrorView message={doc.error} /> : <Loading />}
      </Sheet>
    </AdminPage>
  );
}

function InvoiceView({ d, onOpenOrder }: { d: InvoiceDoc; onOpenOrder: (orderId: number) => void }) {
  const { invoice, order, restaurant: r } = d;
  return (
    <View>
      <T variant="heading">{r.restaurantName}</T>
      <T variant="caption">{[r.address, r.phone, r.email].filter(Boolean).join(' · ')}</T>
      <Divider />
      <KeyValue label="Date" value={`${date(invoice.createdAt)} · ${time(invoice.createdAt)}`} />
      <KeyValue label="Commande" value={<TextLink title={orderNo(order.number)} onPress={() => onOpenOrder(order.id)} />} />
      <KeyValue label="Table" value={String(order.tableNumber)} />
      {order.customerName ? <KeyValue label="Client" value={order.customerName} /> : null}
      {order.payment ? <KeyValue label="Paiement" value={methodLabel[order.payment.method]} /> : null}
      <Divider />
      <OrderLines items={order.items} />
      <Divider />
      <Totals subtotal={order.subtotal} vat={order.vat} vatRate={order.vatRate} discount={order.discount} total={order.total} />
      {order.payment?.reference ? (
        <Row gap={space.sm} style={{ marginTop: space.md }}>
          <T variant="caption">Référence transaction : {order.payment.reference}</T>
        </Row>
      ) : null}
    </View>
  );
}
