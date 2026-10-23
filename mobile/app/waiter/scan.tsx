import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, useOrder, useOrders } from '@/lib/data';
import { orderQrPayload, parseQr } from '@/lib/qr';
import { useRestaurant } from '@/lib/session';
import type { Order, ScanResult } from '@/lib/types';
import {
  alertError, Button, Card, Empty, Field, IconButton, IconName, Pill, Row, Screen, Sheet, StatusPill, T, tap, TextLink,
} from '@/ui';
import { color, font, radius, space } from '@/theme';
import { QRScannerView } from '@/components/QRScanner';
import { OrderLines } from '@/components/OrderParts';
import { useNow } from '@/components/Staff';
import { notify } from '@/components/staff/feedback';
import { recentTableChange } from '@/components/staff/waiterUtils';

type Outcome = { result: ScanResult; order: Order | null; byCode: boolean };

const MESSAGES: Record<Exclude<ScanResult, 'ok'>, { title: string; tone: 'warning' | 'danger'; icon: IconName }> = {
  invalid: { title: 'QR Code invalide', tone: 'danger', icon: 'x-circle' },
  unpaid: { title: "Cette commande n'est pas payée.", tone: 'warning', icon: 'alert-triangle' },
  served: { title: 'Cette commande a déjà été servie.', tone: 'warning', icon: 'alert-triangle' },
  not_ready: { title: "Cette commande n'est pas encore prête.", tone: 'warning', icon: 'clock' },
  cancelled: { title: 'Cette commande a été annulée.', tone: 'danger', icon: 'x-circle' },
  other_restaurant: { title: "Cette commande n'appartient pas à ce restaurant.", tone: 'danger', icon: 'x-circle' },
};

const back = () => (router.canGoBack() ? router.back() : router.replace('/waiter'));

export default function WaiterScan() {
  const { settings } = useRestaurant();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [served, setServed] = useState(false);
  const [serving, setServing] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState('');
  const [noQrOpen, setNoQrOpen] = useState(false);
  // Version vivante de la commande scannée (table modifiée entre-temps, etc.).
  const live = useOrder(outcome?.order?.id ?? 0);
  const order = outcome?.order ? live.data ?? outcome.order : null;

  const check = async (payload: string, byCode = false) => {
    setBusy(true);
    try {
      const r = await api.scanOrder(payload);
      setOutcome({ ...r, byCode });
      notify(r.result === 'ok' ? 'success' : MESSAGES[r.result].tone === 'warning' ? 'warning' : 'error');
    } catch (e) {
      notify('error');
      alertError(e);
    } finally {
      setBusy(false);
    }
  };

  /** Saisie manuelle : contenu brut du QR ou numéro de commande (« 1054 » / « #1054 »). */
  const checkCode = async () => {
    const text = code.trim();
    if (!text) return;
    if (parseQr(text)) return check(text, true);
    const m = /^#?(\d+)$/.exec(text);
    if (!m) return check(text, true);
    const n = Number(m[1]);
    setBusy(true);
    try {
      const find = (list: Order[]) => list.find((o) => o.number === n);
      const found = find(await api.orders({ q: String(n) })) ?? find(await api.orders({ q: String(n), paid: false }));
      if (!found) {
        notify('error');
        setOutcome({ result: 'invalid', order: null, byCode: true });
        return;
      }
      await check(orderQrPayload(found.code, settings.restaurantId), true);
    } catch (e) {
      alertError(e);
    } finally {
      setBusy(false);
    }
  };

  const again = () => { setOutcome(null); setServed(false); setCode(''); };

  const serve = async () => {
    if (!order) return;
    setServing(true);
    try {
      await api.serveOrder(order.id);
      notify('success');
      setServed(true);
    } catch (e) {
      notify('error');
      alertError(e);
    } finally {
      setServing(false);
    }
  };

  if (outcome) {
    return (
      <Screen contentStyle={{ maxWidth: 520 }}>
        <Row style={{ justifyContent: 'space-between', paddingTop: space.lg, paddingBottom: space.xl }}>
          <IconButton icon="arrow-left" label="Retour" onPress={back} />
          <T variant="label">Validation du service</T>
          <View style={{ width: 40 }} />
        </Row>
        {served && order ? (
          <ServedPanel order={order} onAgain={again} />
        ) : outcome.result === 'ok' && order ? (
          <OkPanel order={order} serving={serving} onServe={serve} onAgain={again} />
        ) : (
          <ErrorPanel outcome={outcome} order={order} onAgain={again} />
        )}
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.ink }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1 }}>
          <QRScannerView onScan={(d) => check(d)} paused={busy} hint="Placez le QR de commande dans le cadre" />
          <SafeAreaView edges={['top']} style={st.topBar} pointerEvents="box-none">
            <IconButton icon="arrow-left" label="Retour" onPress={back} />
            <T variant="heading" color={color.onInk}>Scanner une commande</T>
            <View style={{ width: 40 }} />
          </SafeAreaView>
        </View>

        <SafeAreaView edges={['bottom']} style={st.panel}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: codeOpen }}
            onPress={() => { tap(); setCodeOpen((v) => !v); }}
            style={({ pressed }) => [st.collapse, pressed && { opacity: 0.7 }]}
          >
            <Feather name="hash" size={16} color={color.inkSoft} />
            <T variant="bodyStrong" style={{ flex: 1 }}>Saisir le code</T>
            <Feather name={codeOpen ? 'chevron-down' : 'chevron-up'} size={18} color={color.muted} />
          </Pressable>
          {codeOpen ? (
            <View>
              <Field
                value={code}
                onChangeText={setCode}
                placeholder="1054 ou chakulaflow://order/…"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={checkCode}
                hint="Numéro de commande ou contenu du QR"
                style={{ marginBottom: space.md }}
              />
              <Button title="Vérifier" icon="check" loading={busy} disabled={!code.trim()} onPress={checkCode} />
            </View>
          ) : null}
          <View style={{ alignItems: 'center', paddingTop: space.md }}>
            <TextLink title="Servir sans QR" icon="arrow-right" color={color.inkSoft} onPress={() => setNoQrOpen(true)} />
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
      <ReadySheet visible={noQrOpen} onClose={() => setNoQrOpen(false)} />
    </View>
  );
}

function OkPanel({ order, serving, onServe, onAgain }: {
  order: Order; serving: boolean; onServe: () => void; onAgain: () => void;
}) {
  const now = useNow();
  const change = recentTableChange(order, now);
  return (
    <View>
      <Row gap={space.sm}>
        <View style={[st.badge, { backgroundColor: color.successSoft }]}><Feather name="check" size={18} color={color.success} /></View>
        <T variant="label" color={color.success}>QR valide</T>
      </Row>
      <T variant="display" style={{ marginTop: space.md }}>Commande #{order.number}</T>

      <Card tone="ink" style={{ marginVertical: space.xl, alignItems: 'center' }}>
        <T variant="label" color={color.onInk}>Table actuelle</T>
        <T style={st.table} color={color.onInk}>{order.tableNumber}</T>
        {change ? <Pill label={change} icon="map-pin" fg={color.ink} bg={color.accentSoft} /> : null}
      </Card>

      <OrderLines items={order.items} prices={false} />

      <Row gap={space.xl} style={{ marginVertical: space.xl }}>
        <Check label="Paiement" />
        <Check label="Préparation" />
        <StatusPill status={order.status} size="sm" />
      </Row>

      <View style={{ gap: space.md }}>
        <Button title="Marquer comme servie" icon="check" size="lg" loading={serving} onPress={onServe} />
        <Button title="Scanner à nouveau" icon="camera" variant="secondary" onPress={onAgain} />
      </View>
    </View>
  );
}

function Check({ label }: { label: string }) {
  return (
    <Row gap={6}>
      <T variant="bodyStrong">{label}</T>
      <Feather name="check-circle" size={16} color={color.success} />
    </Row>
  );
}

function ServedPanel({ order, onAgain }: { order: Order; onAgain: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xxl }}>
      <View style={[st.bigBadge, { backgroundColor: color.successSoft }]}><Feather name="check" size={30} color={color.success} /></View>
      <T variant="display" align="center">Commande servie</T>
      <T variant="title" color={color.inkSoft} style={{ marginTop: space.sm }}>#{order.number} · Table {order.tableNumber}</T>
      <View style={{ gap: space.md, alignSelf: 'stretch', marginTop: space.xxl }}>
        <Button title="Scanner une autre commande" icon="camera" size="lg" onPress={onAgain} />
        <Button title="Retour au tableau de bord" variant="secondary" onPress={() => router.replace('/waiter')} />
      </View>
    </View>
  );
}

function ErrorPanel({ outcome, order, onAgain }: { outcome: Outcome; order: Order | null; onAgain: () => void }) {
  // Résultat « ok » sans commande ne peut pas arriver ; on retombe sur « invalide ».
  const key = outcome.result === 'ok' ? 'invalid' : outcome.result;
  const m = MESSAGES[key];
  const title = key === 'invalid' && outcome.byCode ? 'Commande introuvable' : m.title;
  const fg = m.tone === 'danger' ? color.danger : color.warning;
  return (
    <View>
      <View style={[st.bigBadge, { backgroundColor: m.tone === 'danger' ? color.dangerSoft : color.warningSoft }]}>
        <Feather name={m.icon} size={30} color={fg} />
      </View>
      <T variant="title" color={fg}>{title}</T>
      {order ? (
        <Card style={{ marginTop: space.xl }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="heading" style={{ fontFamily: font.display }}>#{order.number} · Table {order.tableNumber}</T>
            <StatusPill status={order.status} size="sm" />
          </Row>
          <View style={{ marginTop: space.md }}><OrderLines items={order.items} prices={false} /></View>
        </Card>
      ) : null}
      <View style={{ gap: space.md, marginTop: space.xl }}>
        <Button title="Scanner à nouveau" icon="camera" size="lg" onPress={onAgain} />
        {order ? (
          <Button
            title="Voir la commande"
            icon="arrow-right"
            variant="secondary"
            onPress={() => router.push(`/waiter/order/${order.id}`)}
          />
        ) : null}
      </View>
    </View>
  );
}

/** « Servir sans QR » : commandes prêtes, ouvertes dans la fiche (confirmation avant service). */
function ReadySheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { data } = useOrders({ status: 'ready' });
  const list = data ?? [];
  return (
    <Sheet visible={visible} onClose={onClose} title="Servir sans QR">
      {list.length === 0 ? <Empty icon="coffee" title="Aucune commande prête" /> : (
        <View style={{ gap: space.sm }}>
          {list.map((o) => (
            <Card key={o.id} onPress={() => { onClose(); router.push(`/waiter/order/${o.id}`); }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="heading" style={{ fontFamily: font.display }}>#{o.number} → Table {o.tableNumber}</T>
                <Feather name="chevron-right" size={18} color={color.muted} />
              </Row>
            </Card>
          ))}
        </View>
      )}
    </Sheet>
  );
}

const st = StyleSheet.create({
  topBar: {
    position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: space.xl, paddingTop: space.md,
  },
  panel: {
    backgroundColor: color.bg, paddingHorizontal: space.xl, paddingBottom: space.lg,
    borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
  },
  collapse: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  badge: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  bigBadge: {
    width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: space.xl,
  },
  table: { fontFamily: font.display, fontSize: 96, lineHeight: 104, letterSpacing: -2, fontVariant: ['tabular-nums'] },
});
