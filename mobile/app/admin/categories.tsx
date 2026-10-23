// Catégories du menu : ajout, renommage, suppression, ordre d'affichage côté client.
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { api, useCategories, useItems } from '@/lib/data';
import type { Category } from '@/lib/types';
import { Button, Card, confirmAsync, Field, IconButton, Row, Sheet, T, useToast } from '@/ui';
import { color, space } from '@/theme';
import { AdminPage, plural, QueryState } from '@/components/admin/AdminPage';
import { attempt } from '@/components/admin/Controls';

export default function AdminCategories() {
  const toast = useToast();
  const q = useCategories();
  const items = useItems();
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [rename, setRename] = useState('');
  const [saving, setSaving] = useState(false);

  const countOf = useMemo(() => {
    const m = new Map<number, number>();
    for (const it of items.data ?? []) m.set(it.categoryId, (m.get(it.categoryId) ?? 0) + 1);
    return m;
  }, [items.data]);

  const add = async () => {
    const n = name.trim();
    if (!n) return;
    setAdding(true);
    const ok = await attempt(async () => { await api.createCategory(n); return true; });
    setAdding(false);
    if (ok) { setName(''); toast(`Catégorie « ${n} » ajoutée`); }
  };

  const saveRename = async () => {
    if (!editing || !rename.trim()) return;
    setSaving(true);
    const ok = await attempt(async () => { await api.updateCategory(editing.id, rename.trim()); return true; });
    setSaving(false);
    if (ok) { setEditing(null); toast('Catégorie renommée'); }
  };

  const remove = async (c: Category) => {
    const n = countOf.get(c.id) ?? 0;
    const ok = await confirmAsync(
      `Supprimer « ${c.name} » ?`,
      n ? `Elle contient ${plural(n, 'article', 'articles')} : déplacez-les ou supprimez-les d'abord.` : 'Cette catégorie est vide.',
      'Supprimer',
      true,
    );
    if (!ok) return;
    await attempt(async () => { await api.deleteCategory(c.id); toast('Catégorie supprimée'); });
  };

  const move = (list: Category[], index: number, dir: -1 | 1) =>
    attempt(async () => {
      const ids = list.map((c) => c.id);
      const j = index + dir;
      if (j < 0 || j >= ids.length) return;
      [ids[index], ids[j]] = [ids[j], ids[index]];
      await api.reorderCategories(ids);
    });

  return (
    <AdminPage
      eyebrow="Menu"
      title="Catégories"
      subtitle="L'ordre ci-dessous est celui du menu client."
    >
      <Card style={{ marginBottom: space.lg }}>
        <Row gap={space.sm} wrap style={{ alignItems: 'flex-start' }}>
          <Field
            value={name}
            onChangeText={setName}
            placeholder="Nouvelle catégorie (ex. Desserts)"
            accessibilityLabel="Nom de la nouvelle catégorie"
            onSubmitEditing={add}
            returnKeyType="done"
            maxLength={60}
            style={{ flexGrow: 1, flexBasis: 240, marginBottom: 0 }}
          />
          <Button title="Ajouter" icon="plus" full={false} disabled={!name.trim()} loading={adding} onPress={add} />
        </Row>
      </Card>

      <QueryState q={q} empty={{ icon: 'folder', title: 'Aucune catégorie', message: 'Ajoutez une première catégorie pour organiser le menu.' }}>
        {(list) => (
          <Card padded={false}>
            {list.map((c, i) => {
              const n = countOf.get(c.id) ?? 0;
              return (
                <View key={c.id} style={[st.row, i < list.length - 1 && st.sep]}>
                  <T variant="caption" style={st.pos}>{String(i + 1).padStart(2, '0')}</T>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T variant="bodyStrong" numberOfLines={1}>{c.name}</T>
                    <T variant="caption">{n ? plural(n, 'article', 'articles') : 'Vide'}</T>
                  </View>
                  <Row gap={6}>
                    {i > 0 ? <IconButton icon="arrow-up" label={`Monter ${c.name}`} size={34} onPress={() => move(list, i, -1)} /> : <View style={st.ph} />}
                    {i < list.length - 1 ? <IconButton icon="arrow-down" label={`Descendre ${c.name}`} size={34} onPress={() => move(list, i, 1)} /> : <View style={st.ph} />}
                    <IconButton icon="edit-2" label={`Renommer ${c.name}`} size={34} onPress={() => { setEditing(c); setRename(c.name); }} />
                    <IconButton icon="trash-2" label={`Supprimer ${c.name}`} size={34} onPress={() => remove(c)} />
                  </Row>
                </View>
              );
            })}
          </Card>
        )}
      </QueryState>

      <View style={{ marginTop: space.lg, alignItems: 'flex-start' }}>
        <Button title="Voir les articles" icon="book-open" variant="ghost" size="sm" full={false} onPress={() => router.push('/admin/items')} />
      </View>

      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title="Renommer"
        footer={<Button title="Enregistrer" size="lg" disabled={!rename.trim() || rename.trim() === editing?.name} loading={saving} onPress={saveRename} />}
      >
        <Field label="Nom de la catégorie" value={rename} onChangeText={setRename} autoFocus maxLength={60} onSubmitEditing={saveRename} />
      </Sheet>
    </AdminPage>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 64 },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  pos: { width: 22, fontVariant: ['tabular-nums'] },
  ph: { width: 34, height: 34 },
});
