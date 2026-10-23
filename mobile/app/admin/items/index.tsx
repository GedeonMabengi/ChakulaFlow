// Articles du menu : recherche, catégories, disponibilité inline, édition, suppression.
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { api, useCategories, useItems } from '@/lib/data';
import { money } from '@/lib/format';
import { useRestaurant } from '@/lib/session';
import type { MenuItem } from '@/lib/types';
import { Button, Chips, confirmAsync, IconButton, Row, T, useToast } from '@/ui';
import { color, radius, space } from '@/theme';
import { DishImage } from '@/components/DishImage';
import { AdminPage, FilterBar, plural, QueryState, SearchField, useDebounced } from '@/components/admin/AdminPage';
import { attempt, InlineSwitch } from '@/components/admin/Controls';
import { Column, DataTable } from '@/components/admin/DataTable';
import { StockBadge } from '@/components/admin/Stock';

type Avail = 'all' | 'available' | 'unavailable' | 'low';

export default function AdminItems() {
  const { settings } = useRestaurant();
  const toast = useToast();
  const cur = settings.currency;
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const [cat, setCat] = useState(0);
  const [avail, setAvail] = useState<Avail>('all');

  const q = useItems({
    q: search || undefined,
    categoryId: cat || undefined,
    available: avail === 'available' ? true : avail === 'unavailable' ? false : undefined,
    lowStock: avail === 'low' || undefined,
  });
  const cats = useCategories();
  const catName = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c.name])), [cats.data]);

  const setAvailable = (it: MenuItem, available: boolean) =>
    attempt(async () => {
      await api.updateItem(it.id, { available });
      toast(available ? `${it.name} est disponible` : `${it.name} est indisponible`, 'info');
    });

  const remove = async (it: MenuItem) => {
    const ok = await confirmAsync(
      `Supprimer « ${it.name} » ?`,
      "L'article disparaît du menu. Les commandes passées restent consultables.",
      'Supprimer',
      true,
    );
    if (!ok) return;
    await attempt(async () => { await api.deleteItem(it.id); toast('Article supprimé'); });
  };

  const columns: Column<MenuItem>[] = [
    {
      key: 'name', label: 'Article', flex: 2.2, render: (it) => (
        <Row gap={space.md} style={{ minWidth: 0 }}>
          <DishImage uri={it.imageUrl} name={it.name} size={44} radius={radius.sm} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong" numberOfLines={1}>{it.name}</T>
            <T variant="caption" numberOfLines={1}>{catName.get(it.categoryId) ?? 'Sans catégorie'}</T>
          </View>
        </Row>
      ),
    },
    {
      key: 'price', label: 'Prix', width: 120, align: 'right', render: (it) => it.promoPrice !== null ? (
        <View style={{ alignItems: 'flex-end' }}>
          <T variant="bodyStrong" color={color.accent} style={{ fontVariant: ['tabular-nums'] }}>{money(it.promoPrice, cur)}</T>
          <T variant="caption" style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{money(it.price, cur)}</T>
        </View>
      ) : money(it.price, cur),
    },
    {
      key: 'stock', label: 'Stock', width: 150, render: (it) => (
        <Row gap={space.sm}>
          <T variant="body" style={{ fontVariant: ['tabular-nums'], minWidth: 28 }}>{String(it.stock)}</T>
          <StockBadge item={it} />
        </Row>
      ),
    },
    {
      key: 'avail', label: 'Disponible', width: 140, render: (it) => (
        <InlineSwitch
          value={it.available}
          onChange={(v) => setAvailable(it, v)}
          label={it.available ? 'Disponible' : 'Indisponible'}
          showLabel
        />
      ),
    },
    {
      key: 'actions', label: '', width: 104, align: 'right', render: (it) => (
        <Row gap={space.sm}>
          <IconButton icon="edit-2" label={`Modifier ${it.name}`} size={36} onPress={() => router.push(`/admin/items/${it.id}`)} />
          <IconButton icon="trash-2" label={`Supprimer ${it.name}`} size={36} onPress={() => remove(it)} />
        </Row>
      ),
    },
  ];

  return (
    <AdminPage
      eyebrow="Menu"
      title="Articles"
      subtitle={q.data ? plural(q.data.length, 'article', 'articles') : undefined}
      actions={<Button title="Ajouter un article" icon="plus" size="sm" full={false} onPress={() => router.push('/admin/items/new')} />}
    >
      <FilterBar>
        <SearchField value={text} onChange={setText} placeholder="Rechercher un article" />
      </FilterBar>

      <Chips<number>
        style={{ marginBottom: space.sm }}
        value={cat}
        onChange={setCat}
        options={[{ key: 0, label: 'Toutes catégories' }, ...(cats.data ?? []).map((c) => ({ key: c.id, label: c.name }))]}
      />
      <Chips<Avail>
        style={{ marginBottom: space.lg }}
        value={avail}
        onChange={setAvail}
        options={[
          { key: 'all', label: 'Tous' },
          { key: 'available', label: 'Disponibles' },
          { key: 'unavailable', label: 'Indisponibles' },
          { key: 'low', label: 'Stock faible' },
        ]}
      />

      <QueryState
        q={q}
        empty={{
          icon: 'book-open',
          title: 'Aucun article',
          message: search || cat || avail !== 'all' ? 'Aucun article ne correspond à ces critères.' : 'Ajoutez votre premier plat au menu.',
          action: <Button title="Ajouter un article" icon="plus" full={false} onPress={() => router.push('/admin/items/new')} />,
        }}
      >
        {(list) => (
          <DataTable
            columns={columns}
            rows={list}
            rowKey={(it) => it.id}
            onPressRow={(it) => router.push(`/admin/items/${it.id}`)}
            rowLabel={(it) => `Modifier ${it.name}`}
          />
        )}
      </QueryState>
    </AdminPage>
  );
}
