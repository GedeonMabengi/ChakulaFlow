// Stock : état (Normal / Faible / Rupture), libellés des mouvements, feuille d'ajustement.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/data';
import type { MenuItem, StockMovementType } from '@/lib/types';
import { alertError, Button, Chips, Field, IconButton, KeyValue, Pill, RadioList, Row, Sheet, T, useToast } from '@/ui';
import { color, space } from '@/theme';

export type StockState = 'normal' | 'low' | 'out';

export const stockState = (i: Pick<MenuItem, 'stock' | 'alertThreshold'>): StockState =>
  i.stock <= 0 ? 'out' : i.stock <= i.alertThreshold ? 'low' : 'normal';

export const stockMeta: Record<StockState, { label: string; fg: string; bg: string }> = {
  normal: { label: 'Normal', fg: color.success, bg: color.successSoft },
  low: { label: 'Stock faible', fg: color.warning, bg: color.warningSoft },
  out: { label: 'Rupture', fg: color.danger, bg: color.dangerSoft },
};

export function StockBadge({ item, size = 'sm' }: { item: Pick<MenuItem, 'stock' | 'alertThreshold'>; size?: 'sm' | 'md' }) {
  const m = stockMeta[stockState(item)];
  return <Pill label={m.label} fg={m.fg} bg={m.bg} size={size} />;
}

export const movementLabel: Record<StockMovementType, string> = {
  order: 'Commande',
  restock: 'Réapprovisionnement',
  adjustment: 'Correction manuelle',
  loss: 'Perte',
  cancel: 'Annulation',
};

type AdjustType = Exclude<StockMovementType, 'order' | 'cancel'>;

const parseQty = (s: string) => (/^\d+$/.test(s.trim()) ? parseInt(s.trim(), 10) : NaN);

/** Feuille « Ajuster le stock » : réappro (+), correction (±), perte (−). */
export function AdjustStockSheet({ item, onClose, onDone }: {
  item: MenuItem | null; onClose: () => void; onDone: (updated: MenuItem) => void;
}) {
  const toast = useToast();
  const [type, setType] = useState<AdjustType>('restock');
  const [sign, setSign] = useState<1 | -1>(1);
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setType('restock'); setSign(1); setQty('1'); setReason('');
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = parseQty(qty);
  const delta = Number.isNaN(n) ? 0 : type === 'restock' ? n : type === 'loss' ? -n : sign * n;
  const next = (item?.stock ?? 0) + delta;
  const invalid = Number.isNaN(n) || n <= 0 || next < 0;
  const bump = (d: number) => setQty(String(Math.max(0, (Number.isNaN(n) ? 0 : n) + d)));

  const submit = async () => {
    if (!item || invalid) return;
    setSaving(true);
    try {
      const updated = await api.adjustStock(item.id, { delta, type, reason: reason.trim() || undefined });
      onDone(updated);
      toast(`Stock de ${updated.name} : ${updated.stock}`);
      onClose();
    } catch (e) {
      alertError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={!!item}
      onClose={onClose}
      title="Ajuster le stock"
      footer={item ? (
        <Button
          title={invalid ? 'Indiquez une quantité valide' : `Enregistrer (${delta > 0 ? '+' : '−'}${Math.abs(delta)})`}
          size="lg"
          disabled={invalid}
          loading={saving}
          onPress={submit}
        />
      ) : null}
    >
      {item ? (
        <View>
          <T variant="heading">{item.name}</T>
          <T variant="small" style={{ marginBottom: space.xl }}>Disponible : {item.stock} · Seuil : {item.alertThreshold}</T>

          <T variant="label" style={{ marginBottom: space.md }}>Type de mouvement</T>
          <RadioList<AdjustType>
            value={type}
            onChange={setType}
            options={[
              { key: 'restock', label: 'Réapprovisionnement', hint: 'Ajoute des unités reçues', icon: 'plus-circle' },
              { key: 'adjustment', label: 'Correction', hint: 'Inventaire, erreur de saisie', icon: 'edit-3' },
              { key: 'loss', label: 'Perte', hint: 'Casse, péremption, offert', icon: 'minus-circle' },
            ]}
          />

          {type === 'adjustment' ? (
            <Chips<1 | -1>
              style={{ marginTop: space.lg }}
              value={sign}
              onChange={setSign}
              options={[{ key: 1, label: 'Ajouter' }, { key: -1, label: 'Retirer' }]}
            />
          ) : null}

          <T variant="label" style={{ marginTop: space.xl, marginBottom: space.md }}>Quantité</T>
          <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
            <IconButton icon="minus" label="Diminuer la quantité" size={50} onPress={() => bump(-1)} />
            <Field
              value={qty}
              onChangeText={setQty}
              keyboardType="number-pad"
              accessibilityLabel="Quantité"
              style={{ flex: 1, marginBottom: 0 }}
            />
            <IconButton icon="plus" label="Augmenter la quantité" size={50} onPress={() => bump(1)} />
          </Row>

          <Field
            label="Raison (facultatif)"
            value={reason}
            onChangeText={setReason}
            placeholder={type === 'loss' ? 'ex. Produit périmé' : type === 'restock' ? 'ex. Livraison fournisseur' : 'ex. Inventaire du soir'}
            style={{ marginTop: space.lg }}
          />

          <View style={{ backgroundColor: color.surfaceAlt, borderRadius: 16, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
            <KeyValue label="Stock actuel" value={String(item.stock)} />
            <KeyValue label="Après ajustement" value={next < 0 ? 'Impossible (négatif)' : String(next)} strong />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
