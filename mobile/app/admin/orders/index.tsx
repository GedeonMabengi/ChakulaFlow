// Liste des commandes : supervision en direct, recherche, statuts, filtres détaillés en feuille.
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useAdminTables, useOrders, useUsers } from '@/lib/data';
import { methodLabel, money, orderNo, shortDate, statusShort, time } from '@/lib/format';
import { useRestaurant } from '@/lib/session';
import type { Order, OrderSource, OrderStatus, PaymentMethod } from '@/lib/types';
import { Button, Chips, Pill, PaymentPill, Row, Sheet, StatusPill, T } from '@/ui';
import { color, space } from '@/theme';
import {
  AdminPage, capitalize, FilterBar, isoDay, plural, QueryState, SearchField, sourceLabel, useDebounced,
} from '@/components/admin/AdminPage';
import { Column, DataTable } from '@/components/admin/DataTable';

type StatusKey = 'all' | 'unpaid' | Exclude<OrderStatus, 'pending_payment'>;
const STATUS_KEYS: Exclude<StatusKey, 'all' | 'unpaid'>[] = ['received', 'preparing', 'ready', 'served', 'cancelled'];

type Filters = { date: string; table: number; waiter: number; method: PaymentMethod | 'all'; source: OrderSource | 'all' };
const NO_FILTERS: Filters = { date: '', table: 0, waiter: 0, method: 'all', source: 'all' };

/** Aujourd'hui et les 6 jours précédents. */
function dayOptions() {
  return Array.from({ length: 7 }, (_, k) => {
    const d = new Date();
    d.setDate(d.getDate() - k);
    const label = k === 0 ? "Aujourd'hui" : k === 1 ? 'Hier' : capitalize(d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }));
    return { key: isoDay(d), label };
  });
}

export default function AdminOrders() {
  const { settings } = useRestaurant();
  const cur = settings.currency;
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const [status, setStatus] = useState<StatusKey>('all');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [draft, setDraft] = useState<Filters>(NO_FILTERS);
  const [sheet, setSheet] = useState(false);

  const base = {
    q: search || undefined,
    date: filters.date || undefined,
    tableNumber: filters.table || undefined,
    waiterId: filters.waiter || undefined,
    method: filters.method === 'all' ? undefined : filters.method,
    source: filters.source === 'all' ? undefined : filters.source,
  };
  // Deux lectures fixes (toujours appelées) : commandes payées / non payées. Le statut se filtre ensuite.
  const paidQ = useOrders(base);
  const unpaidQ = useOrders({ ...base, paid: false });
  const tables = useAdminTables();
  const waiters = useUsers({ role: 'waiter' });

  const all = paidQ.data ?? [];
  const rows = useMemo(() => {
    if (status === 'unpaid') return unpaidQ.data ?? [];
    return status === 'all' ? all : all.filter((o) => o.status === status);
  }, [status, all, unpaidQ.data]);

  const activeCount = (Object.keys(NO_FILTERS) as (keyof Filters)[]).filter((k) => filters[k] !== NO_FILTERS[k]).length;
  const days = useMemo(dayOptions, []);

  const columns: Column<Order>[] = [
    { key: 'num', label: 'N°', width: 84, render: (o) => <T variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>{orderNo(o.number)}</T> },
    {
      key: 'time', label: 'Heure', width: 92, render: (o) => (
        <View>
          <T variant="body" style={{ fontVariant: ['tabular-nums'] }}>{time(o.createdAt)}</T>
          <T variant="caption">{shortDate(o.createdAt)}</T>
        </View>
      ),
    },
    { key: 'table', label: 'Table', width: 64, align: 'right', render: (o) => String(o.tableNumber) },
    {
      key: 'who', label: 'Client / origine', flex: 1.4, render: (o) => (
        <View style={{ minWidth: 0 }}>
          <T variant="body" numberOfLines={1}>{o.customerName ?? 'Client invité'}</T>
          <T variant="caption" numberOfLines={1}>{sourceLabel[o.source]}{o.waiterName ? ` · ${o.waiterName}` : ''}</T>
        </View>
      ),
    },
    {
      key: 'items', label: 'Articles', flex: 1.6, hideCompact: true, render: (o) => (
        <T variant="small" numberOfLines={2}>{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</T>
      ),
    },
    { key: 'total', label: 'Total', width: 100, align: 'right', render: (o) => money(o.total, cur) },
    {
      key: 'pay', label: 'Paiement', width: 132, render: (o) => o.payment && o.paidAt
        ? (
          <View style={{ gap: 2 }}>
            <PaymentPill status={o.payment.status} size="sm" />
            <T variant="caption">{methodLabel[o.payment.method]}</T>
          </View>
        )
        : <Pill label="Non payée" size="sm" fg={color.muted} bg={color.surfaceAlt} />,
    },
    { key: 'status', label: 'Statut', width: 140, render: (o) => <StatusPill status={o.status} size="sm" label={statusShort[o.status]} /> },
  ];

  const counts = (k: StatusKey) =>
    k === 'unpaid' ? unpaidQ.data?.length : k === 'all' ? all.length : all.filter((o) => o.status === k).length;

  return (
    <AdminPage
      eyebrow="Supervision"
      title="Commandes"
      subtitle={paidQ.data ? `${plural(rows.length, 'commande', 'commandes')}${activeCount ? ' · filtres actifs' : ''}` : undefined}
      actions={<Button title="Nouvelle commande" icon="plus" size="sm" full={false} onPress={() => router.push('/waiter/new')} />}
    >
      <FilterBar>
        <SearchField value={text} onChange={setText} placeholder="#1054, client, table" />
        <Button
          title={activeCount ? `Filtres (${activeCount})` : 'Filtres'}
          icon="sliders"
          variant={activeCount ? 'primary' : 'secondary'}
          size="sm"
          full={false}
          onPress={() => { setDraft(filters); setSheet(true); }}
        />
      </FilterBar>

      <Chips<StatusKey>
        style={{ marginBottom: space.lg }}
        value={status}
        onChange={setStatus}
        options={[
          { key: 'all', label: 'Toutes', count: counts('all') },
          ...STATUS_KEYS.map((k) => ({ key: k, label: statusShort[k], count: counts(k) })),
          { key: 'unpaid', label: 'Non payées', count: counts('unpaid') },
        ]}
      />

      <QueryState
        q={status === 'unpaid' ? { ...unpaidQ, data: unpaidQ.data ? rows : null } : { ...paidQ, data: paidQ.data ? rows : null }}
        empty={{
          icon: 'inbox',
          title: 'Aucune commande',
          message: search || activeCount ? 'Aucun résultat pour ces critères.' : 'Les commandes client et serveur apparaîtront ici en direct.',
          action: activeCount ? <Button title="Effacer les filtres" variant="secondary" full={false} onPress={() => setFilters(NO_FILTERS)} /> : undefined,
        }}
      >
        {(list) => (
          <DataTable
            columns={columns}
            rows={list}
            rowKey={(o) => o.id}
            onPressRow={(o) => router.push(`/admin/orders/${o.id}`)}
            rowLabel={(o) => `Commande ${o.number}, table ${o.tableNumber}`}
          />
        )}
      </QueryState>

      <Sheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="Filtres"
        footer={
          <Row gap={space.sm}>
            <Button title="Réinitialiser" variant="secondary" style={{ flex: 1 }} onPress={() => setDraft(NO_FILTERS)} />
            <Button title="Appliquer" style={{ flex: 1 }} onPress={() => { setFilters(draft); setSheet(false); }} />
          </Row>
        }
      >
        <FilterGroup title="Date">
          <Chips<string>
            value={draft.date}
            onChange={(date) => setDraft((f) => ({ ...f, date }))}
            options={[{ key: '', label: 'Toutes' }, ...days]}
          />
        </FilterGroup>
        <FilterGroup title="Table">
          <Chips<number>
            value={draft.table}
            onChange={(table) => setDraft((f) => ({ ...f, table }))}
            options={[{ key: 0, label: 'Toutes' }, ...(tables.data ?? []).map((t) => ({ key: t.number, label: String(t.number) }))]}
          />
        </FilterGroup>
        <FilterGroup title="Serveur">
          <Chips<number>
            value={draft.waiter}
            onChange={(waiter) => setDraft((f) => ({ ...f, waiter }))}
            options={[{ key: 0, label: 'Tous' }, ...(waiters.data ?? []).map((u) => ({ key: u.id, label: u.name }))]}
          />
        </FilterGroup>
        <FilterGroup title="Moyen de paiement">
          <Chips<PaymentMethod | 'all'>
            value={draft.method}
            onChange={(method) => setDraft((f) => ({ ...f, method }))}
            options={[
              { key: 'all', label: 'Tous' },
              ...(Object.keys(methodLabel) as PaymentMethod[]).map((m) => ({ key: m, label: methodLabel[m] })),
            ]}
          />
        </FilterGroup>
        <FilterGroup title="Origine">
          <Chips<OrderSource | 'all'>
            value={draft.source}
            onChange={(source) => setDraft((f) => ({ ...f, source }))}
            options={[
              { key: 'all', label: 'Toutes' },
              { key: 'client', label: 'Client (QR / app)' },
              { key: 'assisted', label: 'Assistée (serveur)' },
            ]}
          />
        </FilterGroup>
      </Sheet>
    </AdminPage>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: space.xl }}>
      <T variant="label" style={{ marginBottom: space.sm }}>{title}</T>
      {children}
    </View>
  );
}
