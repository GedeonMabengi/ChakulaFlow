// Détail / préparation d'une commande cuisine : lisible de loin, un seul gros bouton selon le statut.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api, useKitchenOrder } from '@/lib/data';
import { minutesSince, time } from '@/lib/format';
import {
  alertError, Button, Divider, Empty, Field, IconButton, Notice, Pill, RadioList, Row, Screen, Sheet, StatusPill, T,
  TextLink, useToast,
} from '@/ui';
import { color, font, space } from '@/theme';
import { useNow } from '@/components/Staff';
import { notify } from '@/components/staff/feedback';
import { ElapsedBadge, KitchenNote } from '@/components/staff/kitchenTime';

type Reason = 'unavailable' | 'short' | 'other';
const REASONS: { key: Reason; label: string }[] = [
  { key: 'unavailable', label: 'Article indisponible' },
  { key: 'short', label: 'Quantité insuffisante' },
  { key: 'other', label: 'Autre problème' },
];

const back = () => (router.canGoBack() ? router.back() : router.replace('/kitchen'));

export default function KitchenOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useKitchenOrder(Number(id));
  const now = useNow(15000);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [issueFor, setIssueFor] = useState<{ id: number; name: string } | null>(null);
  const [reason, setReason] = useState<Reason>('unavailable');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  // Une fois marquée prête ici : on laisse lire la confirmation puis retour au dashboard.
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(back, 1500);
    return () => clearTimeout(t);
  }, [done]);

  const o = q.data;
  if (!o) {
    return (
      <Screen>
        <View style={{ paddingTop: space.lg }}><IconButton icon="arrow-left" label="Retour" onPress={back} /></View>
        <Empty
          icon="search"
          title="Commande introuvable"
          message={q.error ?? undefined}
          action={<Button title="Retour au tableau" variant="secondary" full={false} onPress={() => router.replace('/kitchen')} />}
        />
      </Screen>
    );
  }

  const advance = async () => {
    setBusy(true);
    try {
      if (o.status === 'received') await api.startOrder(o.id);
      else {
        await api.readyOrder(o.id);
        setDone(true);
      }
      notify('success');
    } catch (e) {
      notify('error');
      alertError(e);
    } finally {
      setBusy(false);
    }
  };

  const message = reason === 'other' ? text.trim() : REASONS.find((r) => r.key === reason)!.label;
  const sendIssue = async () => {
    if (!issueFor) return;
    setSending(true);
    try {
      await api.reportIssue(o.id, issueFor.id, message);
      notify('warning');
      toast('Le serveur est prévenu', 'info');
      setIssueFor(null);
    } catch (e) {
      alertError(e);
    } finally {
      setSending(false);
    }
  };

  const footer = o.status === 'received' ? (
    <Button title="Commencer la préparation" icon="play" size="lg" loading={busy} onPress={advance} style={st.giant} />
  ) : o.status === 'preparing' ? (
    <Button title="Commande prête" icon="check" variant="accent" size="lg" loading={busy} onPress={advance} style={st.giant} />
  ) : o.status === 'ready' ? (
    <Notice
      tone="success"
      title="Prête — en attente du serveur"
      message={o.readyAt ? `Prête à ${time(o.readyAt)}` : undefined}
    />
  ) : null;

  return (
    <Screen footer={footer}>
      <Row style={{ justifyContent: 'space-between', paddingTop: space.lg }}>
        <IconButton icon="arrow-left" label="Retour" onPress={back} />
        <StatusPill status={o.status} />
      </Row>

      <T variant="label" style={{ marginTop: space.xl }}>Commande</T>
      <T style={st.number}>#{o.number}</T>
      <T style={st.table}>TABLE {o.tableNumber}</T>
      <Row wrap gap={space.md} style={{ marginTop: space.lg }}>
        {o.status === 'received' || o.status === 'preparing' ? <ElapsedBadge minutes={minutesSince(o.paidAt, now)} big /> : null}
        <T variant="small">Reçue à {time(o.paidAt)}</T>
      </Row>

      <Divider style={{ marginVertical: space.xl }} />

      <View style={{ gap: space.xl }}>
        {o.items.map((it) => (
          <View key={it.id} style={{ gap: space.sm }}>
            <Row gap={space.md} style={{ alignItems: 'baseline' }}>
              <T style={st.qty}>{it.quantity} ×</T>
              <T style={[st.item, { flex: 1 }]}>{it.name}</T>
            </Row>
            {it.issue ? <Pill label={it.issue} icon="alert-triangle" fg={color.danger} bg={color.dangerSoft} /> : null}
            <TextLink
              title="Signaler un problème"
              icon="alert-triangle"
              color={color.inkSoft}
              onPress={() => { setIssueFor({ id: it.id, name: it.name }); setReason('unavailable'); setText(''); }}
            />
          </View>
        ))}
      </View>

      <Divider style={{ marginVertical: space.xl }} />

      {o.note ? <KitchenNote note={o.note} big /> : <T variant="small">Aucune note du client.</T>}

      <Sheet
        visible={!!issueFor}
        onClose={() => setIssueFor(null)}
        title="Signaler un problème"
        footer={<Button title="Prévenir le serveur" icon="send" loading={sending} disabled={!message} onPress={sendIssue} />}
      >
        <T variant="heading" style={{ marginBottom: space.lg }}>{issueFor?.name}</T>
        <RadioList options={REASONS} value={reason} onChange={setReason} />
        {reason === 'other' ? (
          <Field
            label="Décrivez le problème"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={160}
            autoFocus
            style={{ marginTop: space.lg }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

const st = StyleSheet.create({
  number: { fontFamily: font.display, fontSize: 64, lineHeight: 72, letterSpacing: -1.5, color: color.ink, fontVariant: ['tabular-nums'] },
  table: { fontFamily: font.semibold, fontSize: 34, lineHeight: 42, letterSpacing: 2, color: color.ink },
  qty: { fontFamily: font.display, fontSize: 34, lineHeight: 42, color: color.ink, minWidth: 64, fontVariant: ['tabular-nums'] },
  item: { fontFamily: font.semibold, fontSize: 30, lineHeight: 40, color: color.ink },
  giant: { height: 76 },
});
