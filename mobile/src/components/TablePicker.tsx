// « Préciser ma table » : par QR de table OU par numéro. Même résultat : un numéro de table.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { api } from '../lib/api';
import { parseQr } from '../lib/qr';
import type { DiningTable } from '../lib/types';
import { Button, Loading, Notice, Sheet, T, tap } from '../ui';
import { color, font, radius, space } from '../theme';
import { QRScannerModal } from './QRScanner';

export function TablePicker({ value, onChange, allowScan = true }: {
  value: number | null; onChange: (n: number) => void; allowScan?: boolean;
}) {
  const [tables, setTables] = useState<DiningTable[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.tables().then(setTables).catch((e) => setError(e.message));
  }, []);

  const onScan = async (data: string) => {
    const qr = parseQr(data);
    if (!qr || qr.kind !== 'table') {
      setScanning(false);
      setError("Ce QR n'est pas un QR de table.");
      return;
    }
    setBusy(true);
    try {
      const t = await api.tableByQr(qr.token);
      onChange(t.number);
      setError(null);
    } catch {
      setError('QR de table inconnu. Indiquez le numéro ci-dessous.');
    } finally {
      setBusy(false);
      setScanning(false);
    }
  };

  return (
    <View>
      {allowScan ? (
        <>
          <Button title="Scanner le QR de la table" icon="camera" variant="secondary" onPress={() => setScanning(true)} />
          <View style={st.or}>
            <View style={st.orLine} />
            <T variant="caption">ou indiquez le numéro</T>
            <View style={st.orLine} />
          </View>
        </>
      ) : null}

      {error ? <View style={{ marginBottom: space.lg }}><Notice tone="warning" title={error} /></View> : null}

      {!tables ? <Loading /> : (
        <View style={st.grid}>
          {tables.map((t) => {
            const on = t.number === value;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`Table ${t.number}`}
                onPress={() => { tap(); onChange(t.number); setError(null); }}
                style={({ pressed }) => [st.cell, on && st.cellOn, pressed && !on && { backgroundColor: color.sunk }]}
              >
                <Text style={[st.cellNum, on && { color: color.onInk }]}>{t.number}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <QRScannerModal
        visible={scanning}
        paused={busy}
        onClose={() => setScanning(false)}
        onScan={onScan}
        title="QR de la table"
        hint="Visez le QR posé sur votre table"
      />
    </View>
  );
}

/** Feuille « Préciser ma table » avec confirmation. */
export function TableSheet({ visible, onClose, initial, onConfirm, title = 'Préciser ma table', allowScan = true }: {
  visible: boolean; onClose: () => void; initial: number | null; onConfirm: (n: number) => Promise<void> | void;
  title?: string; allowScan?: boolean;
}) {
  const [value, setValue] = useState<number | null>(initial);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (visible) setValue(initial); }, [visible, initial]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <Button
          title={value ? `Servir à la table ${value}` : 'Choisissez une table'}
          size="lg"
          disabled={!value || value === initial}
          loading={saving}
          onPress={async () => {
            if (!value) return;
            setSaving(true);
            try { await onConfirm(value); onClose(); } finally { setSaving(false); }
          }}
        />
      }
    >
      <T variant="small" style={{ marginBottom: space.xl }}>
        Indiquez où vous êtes assis pour que l'équipe sache où servir. La table n'identifie pas le client.
      </T>
      <TablePicker value={value} onChange={setValue} allowScan={allowScan} />
    </Sheet>
  );
}

/** Ligne « Servir à : Table 10 · Modifier ». */
export function TableRow({ number, onEdit, label = 'Servir à' }: { number: number | null; onEdit?: () => void; label?: string }) {
  return (
    <Pressable
      disabled={!onEdit}
      onPress={() => { tap(); onEdit?.(); }}
      accessibilityRole="button"
      style={({ pressed }) => [st.tableRow, pressed && { opacity: 0.85 }]}
    >
      <View style={st.pin}><Feather name="map-pin" size={16} color={color.accent} /></View>
      <View style={{ flex: 1 }}>
        <T variant="caption">{label}</T>
        <T variant="heading">{number ? `Table ${number}` : 'Table non précisée'}</T>
      </View>
      {onEdit ? <T variant="bodyStrong" color={color.accent}>{number ? 'Modifier' : 'Préciser'}</T> : null}
    </Pressable>
  );
}

const st = StyleSheet.create({
  or: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.xl },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: color.lineStrong },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cell: {
    width: 58, height: 58, borderRadius: radius.md, borderWidth: 1, borderColor: color.line,
    backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center',
  },
  cellOn: { backgroundColor: color.ink, borderColor: color.ink },
  cellNum: { fontFamily: font.display, fontSize: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  tableRow: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg,
    borderRadius: radius.lg, backgroundColor: color.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line,
  },
  pin: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
