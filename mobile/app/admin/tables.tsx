// Tables du restaurant : état en direct, QR permanent (impression, régénération), numéro, activation.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { api, useAdminTables } from '@/lib/data';
import { tableNo, tableStateLabel } from '@/lib/format';
import { tableQrPayload } from '@/lib/qr';
import { useRestaurant } from '@/lib/session';
import type { DiningTable, TableState } from '@/lib/types';
import {
  alertError, Button, confirmAsync, Divider, Field, Pill, Row, Sheet, T, tap, Toggle, useToast,
} from '@/ui';
import { color, font, radius, space, tableTone } from '@/theme';
import { AdminPage, plural, QueryState } from '@/components/admin/AdminPage';
import { attempt } from '@/components/admin/Controls';
import { printHtml, QrBatch, QrImage, qrSheetsHtml } from '@/components/admin/TableQr';

const STATES: TableState[] = ['free', 'occupied', 'ordering', 'ready'];

export default function AdminTables() {
  const toast = useToast();
  const { settings } = useRestaurant();
  const q = useAdminTables();
  const tables = q.data ?? [];
  const [selId, setSelId] = useState<number | null>(null);
  const [numberText, setNumberText] = useState('');
  const [adding, setAdding] = useState(false);
  const [newNumber, setNewNumber] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  // Lot d'impression : QR montés hors écran, capturés puis imprimés.
  const [printJob, setPrintJob] = useState<{ key: number; tables: DiningTable[] } | null>(null);

  const sel = selId === null ? null : tables.find((t) => t.id === selId) ?? null;
  const counts = useMemo(() => {
    const c: Record<TableState, number> = { free: 0, occupied: 0, ordering: 0, ready: 0 };
    for (const t of tables) if (t.active) c[t.state]++;
    return c;
  }, [tables]);
  const inactive = tables.filter((t) => !t.active).length;

  const open = (t: DiningTable) => { setSelId(t.id); setNumberText(String(t.number)); };

  const print = (list: DiningTable[]) => {
    if (!list.length || printJob) return;
    setPrintJob({ key: Date.now(), tables: list });
  };

  const onCaptured = async (r: QrImage[] | Error) => {
    setPrintJob(null);
    if (r instanceof Error) { alertError(r); return; }
    try {
      await printHtml(qrSheetsHtml(settings.restaurantName, r));
    } catch (e) {
      alertError(e);
    }
  };

  const act = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    const done = await attempt(async () => { await fn(); return true; });
    setBusy(null);
    if (done) toast(ok);
    return !!done;
  };

  const regenerate = async (t: DiningTable) => {
    const ok = await confirmAsync(
      `Régénérer le QR de la table ${t.number} ?`,
      "L'ancien QR imprimé ne fonctionnera plus. Pensez à réimprimer le nouveau.",
      'Régénérer',
      true,
    );
    if (ok) await act('regen', () => api.regenerateTableQr(t.id), 'Nouveau QR généré');
  };

  const renumber = async (t: DiningTable) => {
    const n = /^\d+$/.test(numberText.trim()) ? parseInt(numberText.trim(), 10) : NaN;
    if (!Number.isInteger(n) || n < 1) { alertError(new Error('Numéro de table invalide.')); return; }
    if (n === t.number) return;
    await act('number', () => api.updateTable(t.id, { number: n }), `Table ${t.number} renommée en ${n}`);
  };

  const remove = async (t: DiningTable) => {
    const ok = await confirmAsync(`Supprimer la table ${t.number} ?`, 'Son QR ne fonctionnera plus. Les commandes passées restent consultables.', 'Supprimer', true);
    if (!ok) return;
    if (await act('delete', () => api.deleteTable(t.id), `Table ${t.number} supprimée`)) setSelId(null);
  };

  const add = async () => {
    const n = /^\d+$/.test(newNumber.trim()) ? parseInt(newNumber.trim(), 10) : NaN;
    if (!Number.isInteger(n) || n < 1) { alertError(new Error('Numéro de table invalide.')); return; }
    if (await act('add', () => api.createTable(n), `Table ${n} ajoutée`)) setAdding(false);
  };

  const nextNumber = tables.reduce((m, t) => Math.max(m, t.number), 0) + 1;
  const activeTables = tables.filter((t) => t.active);

  return (
    <AdminPage
      eyebrow="Salle"
      title="Tables"
      subtitle={q.data ? `${plural(activeTables.length, 'table active', 'tables actives')}${inactive ? ` · ${inactive} désactivée${inactive > 1 ? 's' : ''}` : ''}` : undefined}
      actions={
        <>
          <Button
            title="Imprimer tous les QR"
            icon="printer"
            variant="secondary"
            size="sm"
            full={false}
            disabled={!activeTables.length}
            loading={!!printJob && printJob.tables.length > 1}
            onPress={() => print(activeTables)}
          />
          <Button title="Ajouter une table" icon="plus" size="sm" full={false} onPress={() => { setNewNumber(String(nextNumber)); setAdding(true); }} />
        </>
      }
    >
      <Row wrap gap={space.sm} style={{ marginBottom: space.xl }}>
        {STATES.map((s) => (
          <Pill key={s} label={`${tableStateLabel[s]} · ${counts[s]}`} fg={tableTone[s].fg} bg={tableTone[s].bg} />
        ))}
        {inactive ? <Pill label={`Désactivée · ${inactive}`} fg={color.muted} bg={color.surfaceAlt} /> : null}
      </Row>

      <QueryState q={q} empty={{ icon: 'grid', title: 'Aucune table', message: 'Ajoutez les tables de la salle pour générer leurs QR.' }}>
        {(list) => (
          <View style={st.grid}>
            {list.map((t) => <Tile key={t.id} t={t} onPress={() => open(t)} />)}
          </View>
        )}
      </QueryState>

      <Sheet visible={!!sel} onClose={() => setSelId(null)} title={sel ? tableNo(sel.number) : ''}>
        {sel ? (
          <View>
            <Row gap={space.sm} style={{ marginBottom: space.lg }}>
              {sel.active
                ? <Pill label={tableStateLabel[sel.state]} fg={tableTone[sel.state].fg} bg={tableTone[sel.state].bg} />
                : <Pill label="Désactivée" fg={color.muted} bg={color.surfaceAlt} />}
            </Row>

            <View style={st.qrCard}>
              <T variant="label">{settings.restaurantName}</T>
              <Text style={st.qrTitle}>TABLE {String(sel.number).padStart(2, '0')}</Text>
              <View style={{ opacity: sel.active ? 1 : 0.35 }}>
                <QRCode value={tableQrPayload(sel.qrToken)} size={200} color={color.ink} backgroundColor="#FFFFFF" />
              </View>
              <T variant="body" align="center" style={{ marginTop: space.lg }}>Scanner ce code pour{'\n'}préciser votre table.</T>
            </View>
            {!sel.active ? (
              <T variant="caption" align="center" style={{ marginTop: space.sm }}>Table désactivée : ce QR est refusé tant qu'elle n'est pas réactivée.</T>
            ) : null}

            <Row gap={space.sm} style={{ marginTop: space.lg }}>
              <Button
                title="Imprimer"
                icon="printer"
                variant="secondary"
                style={{ flex: 1 }}
                loading={!!printJob && printJob.tables.length === 1}
                onPress={() => print([sel])}
              />
              <Button title="Régénérer" icon="refresh-cw" variant="secondary" style={{ flex: 1 }} loading={busy === 'regen'} onPress={() => regenerate(sel)} />
            </Row>

            <Divider style={{ marginVertical: space.xl }} />

            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              <Field
                label="Numéro de table"
                value={numberText}
                onChangeText={setNumberText}
                keyboardType="number-pad"
                style={{ flex: 1, marginBottom: 0 }}
              />
              <Button
                title="Renommer"
                variant="secondary"
                full={false}
                disabled={numberText.trim() === String(sel.number) || !numberText.trim()}
                loading={busy === 'number'}
                onPress={() => renumber(sel)}
              />
            </Row>

            <View style={{ marginTop: space.md }}>
              <Toggle
                value={sel.active}
                onChange={(v) => act('active', () => api.updateTable(sel.id, { active: v }), v ? `Table ${sel.number} activée` : `Table ${sel.number} désactivée`)}
                label="Table active"
                hint="Une table désactivée n'est plus proposée aux clients et son QR est refusé."
              />
            </View>

            <Button
              title="Supprimer la table"
              icon="trash-2"
              variant="danger"
              loading={busy === 'delete'}
              style={{ marginTop: space.lg }}
              onPress={() => remove(sel)}
            />
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={adding}
        onClose={() => setAdding(false)}
        title="Ajouter une table"
        footer={<Button title="Ajouter" size="lg" disabled={!newNumber.trim()} loading={busy === 'add'} onPress={add} />}
      >
        <Field label="Numéro" value={newNumber} onChangeText={setNewNumber} keyboardType="number-pad" autoFocus onSubmitEditing={add} />
        <T variant="small">Un QR permanent est généré automatiquement.</T>
      </Sheet>

      {printJob ? <QrBatch key={printJob.key} tables={printJob.tables} onDone={onCaptured} /> : null}
    </AdminPage>
  );
}

function Tile({ t, onPress }: { t: DiningTable; onPress: () => void }) {
  const tone = t.active ? tableTone[t.state] : { fg: color.muted, bg: color.surfaceAlt };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Table ${t.number}, ${t.active ? tableStateLabel[t.state] : 'désactivée'}`}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [st.tile, !t.active && { borderStyle: 'dashed' }, pressed && { backgroundColor: color.surfaceAlt }]}
    >
      <View style={[st.dot, { backgroundColor: tone.fg }]} />
      <Text style={[st.tileNum, !t.active && { color: color.muted }]}>{String(t.number).padStart(2, '0')}</Text>
      <T variant="caption" color={tone.fg} numberOfLines={1}>{t.active ? tableStateLabel[t.state] : 'Désactivée'}</T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    width: 150, flexGrow: 1, maxWidth: 220, padding: space.lg, borderRadius: radius.md, gap: space.xs,
    backgroundColor: color.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong,
  },
  dot: { position: 'absolute', top: space.lg, right: space.lg, width: 8, height: 8, borderRadius: 4 },
  tileNum: { fontFamily: font.display, fontSize: 34, lineHeight: 40, color: color.ink, fontVariant: ['tabular-nums'] },
  qrCard: {
    alignItems: 'center', padding: space.xl, backgroundColor: '#FFFFFF', borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong,
  },
  qrTitle: { fontFamily: font.display, fontSize: 30, letterSpacing: -0.5, color: color.ink, marginTop: space.xs, marginBottom: space.lg },
});
