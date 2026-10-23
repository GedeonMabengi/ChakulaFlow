// Paiements / transactions : statuts, moyens, recherche, détail (reçu, monnaie), remboursement.
import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { api, usePayments } from '@/lib/data';
import { date, methodLabel, money, orderNo, paymentStatusLabel, shortDate, time } from '@/lib/format';
import { useRestaurant } from '@/lib/session';
import type { Payment, PaymentMethod, PaymentStatus } from '@/lib/types';
import {
  Button, Chips, confirmAsync, KeyValue, Notice, PaymentPill, Row, Sheet, Stat, T, TextLink, useToast,
} from '@/ui';
import { color, font, space } from '@/theme';
import { AdminPage, FilterBar, providerLabel, QueryState, SearchField, useDebounced } from '@/components/admin/AdminPage';
import { attempt } from '@/components/admin/Controls';
import { Column, DataTable } from '@/components/admin/DataTable';

type StatusKey = 'all' | PaymentStatus;
type MethodKey = 'all' | PaymentMethod;
const STATUSES: PaymentStatus[] = ['success', 'pending', 'failed', 'cancelled', 'refunded'];

export default function AdminPayments() {
  const { settings } = useRestaurant();
  const toast = useToast();
  const cur = settings.currency;
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const [status, setStatus] = useState<StatusKey>('all');
  const [method, setMethod] = useState<MethodKey>('all');
  const [selId, setSelId] = useState<number | null>(null);
  const [refunding, setRefunding] = useState(false);

  // Méthode + recherche côté lecture ; le statut se filtre ensuite pour garder résumé et compteurs.
  const q = usePayments({ method: method === 'all' ? undefined : method, q: search || undefined });
  const all = q.data ?? [];
  const rows = useMemo(() => (status === 'all' ? all : all.filter((p) => p.status === status)), [all, status]);
  const sel = selId === null ? null : all.find((p) => p.id === selId) ?? null;

  const summary = useMemo(() => {
    const ok = all.filter((p) => p.status === 'success');
    return {
      cashed: ok.reduce((n, p) => n + p.amount, 0),
      success: ok.length,
      failed: all.filter((p) => p.status === 'failed').length,
      refunded: all.filter((p) => p.status === 'refunded').reduce((n, p) => n + p.amount, 0),
    };
  }, [all]);

  const refund = async (p: Payment) => {
    const ok = await confirmAsync(
      `Rembourser ${money(p.amount, cur)} ?`,
      `Transaction ${p.reference ?? ''} · Commande ${orderNo(p.orderNumber)}. Le paiement passera en « Remboursé ».`,
      'Rembourser',
      true,
    );
    if (!ok) return;
    setRefunding(true);
    const done = await attempt(async () => { await api.refundPayment(p.id); return true; });
    setRefunding(false);
    if (done) toast('Paiement remboursé');
  };

  const columns: Column<Payment>[] = [
    {
      key: 'ref', label: 'Transaction', flex: 1.4, render: (p) => (
        <View style={{ minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>{p.reference ? `#${p.reference}` : `#${p.id}`}</T>
          <T variant="caption">Commande {orderNo(p.orderNumber)}</T>
        </View>
      ),
    },
    { key: 'date', label: 'Date', width: 130, render: (p) => `${shortDate(p.createdAt)} ${time(p.createdAt)}` },
    { key: 'method', label: 'Moyen', width: 130, render: (p) => methodLabel[p.method] },
    { key: 'amount', label: 'Montant', width: 110, align: 'right', render: (p) => money(p.amount, cur) },
    { key: 'status', label: 'Statut', width: 120, render: (p) => <PaymentPill status={p.status} size="sm" /> },
  ];

  return (
    <AdminPage eyebrow="Finance" title="Paiements" subtitle="Transactions en ligne et encaissements au comptoir">
      <Row wrap gap={space.md} style={{ marginBottom: space.xl }}>
        <Stat icon="dollar-sign" label="Encaissé" value={money(summary.cashed, cur)} hint={method === 'all' ? 'Tous moyens' : methodLabel[method]} />
        <Stat icon="check-circle" label="Réussis" value={summary.success} tone={color.success} />
        <Stat icon="x-circle" label="Échoués" value={summary.failed} tone={summary.failed ? color.danger : undefined} />
        <Stat icon="rotate-ccw" label="Remboursé" value={money(summary.refunded, cur)} tone={summary.refunded ? color.info : undefined} />
      </Row>

      <FilterBar>
        <SearchField value={text} onChange={setText} placeholder="Référence ou n° de commande" />
      </FilterBar>
      <Chips<StatusKey>
        style={{ marginBottom: space.sm }}
        value={status}
        onChange={setStatus}
        options={[
          { key: 'all', label: 'Toutes', count: all.length },
          ...STATUSES.map((s) => ({ key: s, label: paymentStatusLabel[s], count: all.filter((p) => p.status === s).length })),
        ]}
      />
      <Chips<MethodKey>
        style={{ marginBottom: space.lg }}
        value={method}
        onChange={setMethod}
        options={[
          { key: 'all', label: 'Tous moyens' },
          ...(Object.keys(methodLabel) as PaymentMethod[]).map((m) => ({ key: m, label: methodLabel[m] })),
        ]}
      />

      <QueryState
        q={{ ...q, data: q.data ? rows : null }}
        empty={{ icon: 'credit-card', title: 'Aucune transaction', message: 'Les paiements clients et les encaissements serveur apparaîtront ici.' }}
      >
        {(list) => (
          <DataTable
            columns={columns}
            rows={list}
            rowKey={(p) => p.id}
            onPressRow={(p) => setSelId(p.id)}
            rowLabel={(p) => `Transaction ${p.reference ?? p.id}, ${money(p.amount, cur)}`}
          />
        )}
      </QueryState>

      <Sheet
        visible={!!sel}
        onClose={() => setSelId(null)}
        title="Transaction"
        footer={sel?.status === 'success' ? (
          <Button title="Rembourser" icon="rotate-ccw" variant="danger" size="lg" loading={refunding} onPress={() => refund(sel)} />
        ) : undefined}
      >
        {sel ? (
          <View>
            <Row gap={space.md} style={{ justifyContent: 'space-between', marginBottom: space.lg }}>
              <Text selectable style={{ fontFamily: font.semibold, fontSize: 16, color: color.ink, flexShrink: 1 }}>
                {sel.reference ? `#${sel.reference}` : `#${sel.id}`}
              </Text>
              <PaymentPill status={sel.status} />
            </Row>
            <T variant="number" style={{ marginBottom: space.lg }}>{money(sel.amount, cur)}</T>
            <KeyValue label="Commande" value={<TextLink title={orderNo(sel.orderNumber)} onPress={() => { setSelId(null); router.push(`/admin/orders/${sel.orderId}`); }} />} />
            <KeyValue label="Moyen" value={methodLabel[sel.method]} />
            <KeyValue label="Prestataire" value={providerLabel[sel.provider]} />
            <KeyValue label="Date" value={`${date(sel.createdAt)} · ${time(sel.createdAt)}`} />
            {sel.method === 'cash' || sel.amountReceived !== null ? (
              <View style={{ marginTop: space.md, paddingTop: space.md, borderTopWidth: 0.5, borderTopColor: color.line }}>
                <KeyValue label="Montant reçu" value={sel.amountReceived !== null ? money(sel.amountReceived, cur) : '—'} />
                <KeyValue label="Monnaie rendue" value={sel.change !== null ? money(sel.change, cur) : '—'} />
              </View>
            ) : null}
            {sel.status === 'success' ? (
              <View style={{ marginTop: space.lg }}>
                <Notice
                  tone="info"
                  title="Remboursement"
                  message="Rembourser ne modifie pas la commande. Pour remettre les articles en stock, annulez la commande depuis sa fiche."
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </AdminPage>
  );
}
