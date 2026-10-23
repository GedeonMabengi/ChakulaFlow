// Gestion du stock : état (Normal / Faible / Rupture), ajustements tracés, disponibilité, historique.
import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { api, useItems } from '@/lib/data';
import type { MenuItem } from '@/lib/types';
import { Button, Chips, IconButton, Row, Stat, T, useToast } from '@/ui';
import { color, radius, space } from '@/theme';
import { DishImage } from '@/components/DishImage';
import { AdminPage, FilterBar, QueryState, SearchField, useDebounced } from '@/components/admin/AdminPage';
import { attempt, InlineSwitch } from '@/components/admin/Controls';
import { Column, DataTable } from '@/components/admin/DataTable';
import { AdjustStockSheet, StockBadge, stockMeta, StockState, stockState } from '@/components/admin/Stock';

type Filter = 'all' | StockState;

export default function AdminStock() {
  const toast = useToast();
  const q = useItems();
  const [text, setText] = useState('');
  const search = useDebounced(text.trim().toLowerCase(), 200);
  const [filter, setFilter] = useState<Filter>('all');
  const [adjustId, setAdjustId] = useState<number | null>(null);

  const all = q.data ?? [];
  const counts = useMemo(() => {
    const c: Record<StockState, number> = { normal: 0, low: 0, out: 0 };
    for (const it of all) c[stockState(it)]++;
    return c;
  }, [all]);

  const rows = useMemo(() => all
    .filter((it) => (filter === 'all' || stockState(it) === filter) && (!search || it.name.toLowerCase().includes(search)))
    // Ruptures puis stocks faibles en tête : ce qui demande une action.
    .sort((a, b) => order(stockState(a)) - order(stockState(b)) || a.name.localeCompare(b.name)),
  [all, filter, search]);

  // Article ouvert dans la feuille, relu en direct depuis le store.
  const adjusting = adjustId === null ? null : all.find((it) => it.id === adjustId) ?? null;

  const setAvailable = (it: MenuItem, available: boolean) =>
    attempt(async () => {
      await api.updateItem(it.id, { available });
      toast(available ? `${it.name} remis en vente` : `${it.name} retiré de la vente`, 'info');
    });

  const columns: Column<MenuItem>[] = [
    {
      key: 'name', label: 'Article', flex: 2, render: (it) => (
        <Row gap={space.md} style={{ minWidth: 0 }}>
          <DishImage uri={it.imageUrl} name={it.name} size={36} radius={radius.sm} />
          <T variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>{it.name}</T>
        </Row>
      ),
    },
    {
      key: 'stock', label: 'Disponible', width: 100, align: 'right', render: (it) => (
        <T variant="heading" color={stockMeta[stockState(it)].fg} style={{ fontVariant: ['tabular-nums'] }}>{String(it.stock)}</T>
      ),
    },
    { key: 'min', label: 'Seuil', width: 72, align: 'right', render: (it) => String(it.alertThreshold) },
    { key: 'state', label: 'État', width: 130, render: (it) => <StockBadge item={it} /> },
    {
      key: 'sale', label: 'En vente', width: 110, render: (it) => (
        <InlineSwitch value={it.available} onChange={(v) => setAvailable(it, v)} label={it.available ? 'Oui' : 'Non'} showLabel />
      ),
    },
    {
      key: 'actions', label: '', width: 156, align: 'right', render: (it) => (
        <Row gap={space.sm}>
          <Button title="Ajuster" icon="sliders" size="sm" variant="secondary" full={false} onPress={() => setAdjustId(it.id)} />
          <IconButton icon="clock" label={`Historique de ${it.name}`} size={38} onPress={() => router.push(`/admin/stock/movements?itemId=${it.id}`)} />
        </Row>
      ),
    },
  ];

  return (
    <AdminPage
      eyebrow="Stocks"
      title="Gestion du stock"
      subtitle="Chaque paiement confirmé décrémente le stock ; chaque mouvement est tracé."
      actions={<Button title="Mouvements" icon="list" variant="secondary" size="sm" full={false} onPress={() => router.push('/admin/stock/movements')} />}
    >
      <Row wrap gap={space.md} style={{ marginBottom: space.xl }}>
        <Stat icon="check-circle" label="Normal" value={counts.normal} tone={color.success} />
        <Stat icon="alert-triangle" label="Stock faible" value={counts.low} tone={counts.low ? color.warning : undefined} />
        <Stat icon="x-circle" label="Rupture" value={counts.out} tone={counts.out ? color.danger : undefined} />
      </Row>

      <FilterBar>
        <SearchField value={text} onChange={setText} placeholder="Rechercher un article" />
      </FilterBar>
      <Chips<Filter>
        style={{ marginBottom: space.lg }}
        value={filter}
        onChange={setFilter}
        options={[
          { key: 'all', label: 'Tous', count: all.length },
          { key: 'out', label: 'Rupture', count: counts.out },
          { key: 'low', label: 'Stock faible', count: counts.low },
          { key: 'normal', label: 'Normal', count: counts.normal },
        ]}
      />

      <QueryState
        q={{ ...q, data: q.data ? rows : null }}
        empty={{ icon: 'layers', title: 'Aucun article', message: search || filter !== 'all' ? 'Aucun article ne correspond.' : 'Ajoutez des articles au menu pour suivre leur stock.' }}
      >
        {(list) => (
          <DataTable
            columns={columns}
            rows={list}
            rowKey={(it) => it.id}
            onPressRow={(it) => setAdjustId(it.id)}
            rowLabel={(it) => `Ajuster le stock de ${it.name}`}
          />
        )}
      </QueryState>

      <AdjustStockSheet item={adjusting} onClose={() => setAdjustId(null)} onDone={() => {}} />
    </AdminPage>
  );
}

const order = (s: StockState) => (s === 'out' ? 0 : s === 'low' ? 1 : 2);
