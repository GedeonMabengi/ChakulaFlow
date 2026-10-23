// Ajouter / modifier un article (`id === 'new'` = création).
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { api, useCategories, useItem, useItems } from '@/lib/data';
import { money, parseMoney } from '@/lib/format';
import { useRestaurant } from '@/lib/session';
import type { MenuItem } from '@/lib/types';
import {
  Button, Chips, confirmAsync, Field, Loading, Notice, Row, T, TextLink, Toggle, useToast,
} from '@/ui';
import { color, radius, space } from '@/theme';
import { DishImage } from '@/components/DishImage';
import { AdminPage, Grid, Panel, QueryState } from '@/components/admin/AdminPage';
import { attempt, pickImage } from '@/components/admin/Controls';
import { StockBadge } from '@/components/admin/Stock';

type Form = {
  name: string; description: string; price: string; promo: string; categoryId: number | null;
  prepMinutes: string; position: string; stock: string; alertThreshold: string; available: boolean; imageUrl: string | null;
};
type Errors = Partial<Record<keyof Form, string>>;

const centsToInput = (c: number | null) => (c === null ? '' : String(c / 100).replace('.', ','));
const intOrNull = (s: string) => (/^\d+$/.test(s.trim()) ? parseInt(s.trim(), 10) : null);

const fromItem = (it: MenuItem): Form => ({
  name: it.name, description: it.description, price: centsToInput(it.price), promo: centsToInput(it.promoPrice),
  categoryId: it.categoryId, prepMinutes: it.prepMinutes === null ? '' : String(it.prepMinutes),
  position: String(it.position), stock: String(it.stock), alertThreshold: String(it.alertThreshold),
  available: it.available, imageUrl: it.imageUrl,
});

const BLANK: Form = {
  name: '', description: '', price: '', promo: '', categoryId: null, prepMinutes: '', position: '',
  stock: '0', alertThreshold: '5', available: true, imageUrl: null,
};

export default function AdminItemEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  // Hooks toujours appelés ; en création, `useItem(-1)` renvoie une erreur ignorée.
  const q = useItem(isNew ? -1 : Number(id));
  const cats = useCategories();
  const all = useItems();

  const title = isNew ? 'Nouvel article' : q.data?.name ?? 'Article';
  return (
    <AdminPage back="/admin/items" eyebrow={isNew ? 'Menu · création' : 'Menu · modification'} title={title}>
      {isNew ? (
        cats.data && all.data
          ? <ItemForm item={null} categories={cats.data} nextPosition={all.data.reduce((m, i) => Math.max(m, i.position + 1), 0)} />
          : <Loading />
      ) : (
        <QueryState q={q}>
          {(item) => <ItemForm key={item.id} item={item} categories={cats.data ?? []} nextPosition={0} />}
        </QueryState>
      )}
    </AdminPage>
  );
}

function ItemForm({ item, categories, nextPosition }: {
  item: MenuItem | null; categories: { id: number; name: string }[]; nextPosition: number;
}) {
  const { settings } = useRestaurant();
  const toast = useToast();
  const cur = settings.currency;
  const [f, setF] = useState<Form>(() => (item ? fromItem(item) : { ...BLANK, position: String(nextPosition) }));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  // Catégorie par défaut en création.
  useEffect(() => {
    if (f.categoryId === null && categories[0]) set('categoryId', categories[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories]);

  const validate = () => {
    const e: Errors = {};
    const price = parseMoney(f.price);
    const promo = f.promo.trim() ? parseMoney(f.promo) : null;
    if (!f.name.trim()) e.name = 'Le nom est requis.';
    if (!f.price.trim() || Number.isNaN(price) || price < 0) e.price = 'Indiquez un prix valide (ex. 10 ou 10,50).';
    if (promo !== null && (Number.isNaN(promo) || promo < 0)) e.promo = 'Prix promotionnel invalide.';
    else if (promo !== null && !Number.isNaN(price) && promo >= price) e.promo = 'Le prix promotionnel doit être inférieur au prix.';
    if (f.categoryId === null) e.categoryId = 'Choisissez une catégorie.';
    const prep = f.prepMinutes.trim() ? intOrNull(f.prepMinutes) : null;
    if (f.prepMinutes.trim() && (prep === null || prep > 600)) e.prepMinutes = 'Entre 0 et 600 minutes.';
    if (f.position.trim() && intOrNull(f.position) === null) e.position = 'Nombre entier attendu.';
    if (intOrNull(f.alertThreshold) === null) e.alertThreshold = 'Nombre entier attendu.';
    if (!item && intOrNull(f.stock) === null) e.stock = 'Nombre entier attendu.';
    setErrors(e);
    return Object.keys(e).length === 0 ? { price, promo, prep } : null;
  };

  const save = async () => {
    const v = validate();
    if (!v || f.categoryId === null) return;
    const body = {
      categoryId: f.categoryId,
      name: f.name.trim(),
      description: f.description.trim(),
      price: v.price,
      promoPrice: v.promo,
      imageUrl: f.imageUrl,
      available: f.available,
      alertThreshold: intOrNull(f.alertThreshold) ?? 5,
      prepMinutes: v.prep,
      position: intOrNull(f.position) ?? nextPosition,
    };
    setSaving(true);
    const ok = await attempt(async () => {
      if (item) await api.updateItem(item.id, body);
      else await api.createItem({ ...body, stock: intOrNull(f.stock) ?? 0 });
      return true;
    });
    setSaving(false);
    if (!ok) return;
    toast(item ? 'Article enregistré' : 'Article créé');
    if (router.canGoBack()) router.back();
    else router.replace('/admin/items');
  };

  const remove = async () => {
    if (!item) return;
    const ok = await confirmAsync(`Supprimer « ${item.name} » ?`, "L'article disparaît du menu. Les commandes passées restent consultables.", 'Supprimer', true);
    if (!ok) return;
    const done = await attempt(async () => { await api.deleteItem(item.id); return true; });
    if (!done) return;
    toast('Article supprimé');
    router.replace('/admin/items');
  };

  const choose = async () => {
    setUploading(true);
    const url = await attempt(pickImage);
    setUploading(false);
    if (url) set('imageUrl', url);
  };

  const pricePreview = parseMoney(f.price);

  return (
    <View>
      <Grid min={360}>
        <View style={{ gap: space.lg }}>
          <Panel title="Informations">
            <Field label="Nom" value={f.name} onChangeText={(v) => set('name', v)} error={errors.name} placeholder="ex. Poulet braisé" maxLength={80} />
            <Field
              label="Description"
              value={f.description}
              onChangeText={(v) => set('description', v)}
              placeholder="Poulet grillé accompagné de…"
              multiline
              maxLength={400}
            />
            <T variant="caption" color={color.inkSoft} style={{ marginBottom: 6 }}>Catégorie</T>
            {categories.length ? (
              <Chips<number>
                value={f.categoryId ?? -1}
                onChange={(c) => set('categoryId', c)}
                options={categories.map((c) => ({ key: c.id, label: c.name }))}
              />
            ) : (
              <TextLink title="Créer une catégorie d'abord" onPress={() => router.push('/admin/categories')} />
            )}
            {errors.categoryId ? <T variant="caption" color={color.danger} style={{ marginTop: 6 }}>{errors.categoryId}</T> : null}
          </Panel>

          <Panel title="Prix">
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Field
                label={`Prix (${cur})`}
                value={f.price}
                onChangeText={(v) => set('price', v)}
                keyboardType="decimal-pad"
                placeholder="10,00"
                error={errors.price}
                style={{ flex: 1 }}
              />
              <Field
                label={`Prix promotionnel (${cur})`}
                value={f.promo}
                onChangeText={(v) => set('promo', v)}
                keyboardType="decimal-pad"
                placeholder="Facultatif"
                error={errors.promo}
                style={{ flex: 1 }}
              />
            </Row>
            {!Number.isNaN(pricePreview) && pricePreview > 0 ? (
              <T variant="caption">
                TVA {Math.round(settings.vatRate * 100)} % appliquée à la commande · prix affiché {money(f.promo.trim() && !Number.isNaN(parseMoney(f.promo)) ? parseMoney(f.promo) : pricePreview, cur)}
              </T>
            ) : null}
          </Panel>

          <Panel title="Service">
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Field
                label="Temps de préparation (min)"
                value={f.prepMinutes}
                onChangeText={(v) => set('prepMinutes', v)}
                keyboardType="number-pad"
                placeholder="ex. 15"
                error={errors.prepMinutes}
                style={{ flex: 1 }}
              />
              <Field
                label="Ordre d'affichage"
                value={f.position}
                onChangeText={(v) => set('position', v)}
                keyboardType="number-pad"
                error={errors.position}
                style={{ flex: 1 }}
              />
            </Row>
          </Panel>
        </View>

        <View style={{ gap: space.lg }}>
          <Panel title="Image">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={f.imageUrl ? "Changer l'image" : 'Choisir une image'}
              onPress={choose}
              disabled={uploading}
              style={({ pressed }) => [pressed && { opacity: 0.85 }]}
            >
              <DishImage uri={f.imageUrl} name={f.name || 'Article'} radius={radius.md} />
              <View style={st.imageBadge}>
                <Feather name={uploading ? 'loader' : 'camera'} size={14} color={color.onInk} />
                <T variant="caption" color={color.onInk}>{uploading ? 'Envoi…' : f.imageUrl ? 'Changer' : 'Choisir une image'}</T>
              </View>
            </Pressable>
            {f.imageUrl ? (
              <View style={{ marginTop: space.md }}>
                <TextLink title="Retirer l'image" color={color.muted} onPress={() => set('imageUrl', null)} />
              </View>
            ) : (
              <T variant="caption" style={{ marginTop: space.md }}>Format 4:3, JPEG ou PNG. Recadrage proposé à la sélection.</T>
            )}
          </Panel>

          <Panel title="Disponibilité et stock">
            <Toggle
              value={f.available}
              onChange={(v) => set('available', v)}
              label="Disponible à la commande"
              hint={f.available ? 'Visible et commandable au menu.' : 'Affiché grisé au menu, non commandable.'}
            />
            <View style={{ marginVertical: space.md }}>
              <Notice
                tone="info"
                title="Disponibilité commerciale ≠ stock"
                message="La disponibilité dit si le restaurant accepte les commandes pour ce plat. Le stock compte les unités réellement disponibles : il baisse à chaque paiement confirmé et chaque mouvement est tracé."
              />
            </View>
            {item ? (
              <View>
                <Row gap={space.md} style={{ justifyContent: 'space-between', paddingVertical: space.sm }}>
                  <View>
                    <T variant="caption">Stock actuel</T>
                    <T variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{item.stock} unités</T>
                  </View>
                  <StockBadge item={item} size="md" />
                </Row>
                <TextLink title="Ajuster dans Gestion du stock" icon="arrow-right" onPress={() => router.push('/admin/stock')} />
              </View>
            ) : (
              <Field
                label="Stock initial"
                value={f.stock}
                onChangeText={(v) => set('stock', v)}
                keyboardType="number-pad"
                error={errors.stock}
                hint="Enregistré comme réapprovisionnement « Stock initial »."
              />
            )}
            <Field
              label="Seuil d'alerte"
              value={f.alertThreshold}
              onChangeText={(v) => set('alertThreshold', v)}
              keyboardType="number-pad"
              error={errors.alertThreshold}
              hint="En dessous, l'article passe en « Stock faible »."
              style={{ marginTop: item ? space.lg : 0, marginBottom: 0 }}
            />
          </Panel>
        </View>
      </Grid>

      <View style={st.actions}>
        {item ? <Button title="Supprimer" icon="trash-2" variant="danger" full={false} onPress={remove} /> : <View />}
        <Row gap={space.sm}>
          <Button title="Annuler" variant="ghost" full={false} onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin/items'))} />
          <Button title={item ? 'Enregistrer' : "Créer l'article"} icon="check" full={false} loading={saving} onPress={save} />
        </Row>
      </View>
      {Object.keys(errors).some((k) => errors[k as keyof Form]) ? (
        <T variant="caption" color={color.danger} align="right" style={{ marginTop: space.sm }}>Corrigez les champs signalés.</T>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  imageBadge: {
    position: 'absolute', right: space.md, bottom: space.md, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(26,25,22,0.72)', paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill,
  },
  actions: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: space.md,
    marginTop: space.xl, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.lineStrong,
  },
});
