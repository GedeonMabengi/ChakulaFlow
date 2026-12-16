// Le serveur (ou le store local en démo) reste la source de vérité : payé uniquement si order.paidAt.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { api, useOrderByCode } from '@/lib/data';
import { money, orderNo } from '@/lib/format';
import { useRestaurant } from '@/lib/session';
import type { PaymentMethod } from '@/lib/types';
import {
  alertError, Button, Card, Empty, Header, IconName, Loading, Notice, RadioList, Row, Screen, Section, T, TextLink,
} from '@/ui';
import { color, font, radius, space } from '@/theme';

/** Le succès n'est pas une phase : il se déduit de `order.paidAt` (réactif). */
type Phase = 'choose' | 'demo' | 'waiting' | 'failed' | 'cancelled';
type OnlineMethod = Extract<PaymentMethod, 'mobile_money' | 'card'>;

const METHODS: { key: OnlineMethod; label: string; hint: string; icon: IconName }[] = [
  { key: 'mobile_money', label: 'Mobile Money', hint: 'Payez depuis votre téléphone', icon: 'smartphone' },
  { key: 'card', label: 'Carte', hint: 'Visa, Mastercard', icon: 'credit-card' },
];

export default function PayScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { settings } = useRestaurant();
  const q = useOrderByCode(code ?? '');
  const [phase, setPhase] = useState<Phase>('choose');
  const [method, setMethod] = useState<OnlineMethod | null>(null);
  const [paymentId, setPaymentId] = useState<number | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<'pay' | 'success' | 'failed' | 'cancel' | null>(null);
  const arrived = useRef(false);
  const order = q.data;
  const c = settings.currency;

  const methods = METHODS.filter((m) => settings.paymentMethods[m.key]);
  const chosen = method ?? methods[0]?.key ?? null;

  const paidAt = order?.paidAt ?? null;
  // Payée pendant cet écran (simulation, ou encaissement par un serveur) -> « Paiement confirmé ».
  const success = !!paidAt && phase !== 'choose';

  // Déjà payée à l'arrivée -> détail de la commande.
  useEffect(() => {
    if (paidAt && phase === 'choose') router.replace(`/order/${code}`);
  }, [paidAt, phase, code]);

  // À l'arrivée : un paiement encore en attente -> reprise de la simulation.
  useEffect(() => {
    if (!order || arrived.current) return;
    arrived.current = true;
    if (!order.paidAt && order.payment?.status === 'pending') {
      setPaymentId(order.payment.id);
      setPhase(settings.demoPayments ? 'demo' : 'waiting');
    }
  }, [order, settings.demoPayments]);

  useEffect(() => {
    if (phase !== 'waiting' || order?.payment?.id !== paymentId) return;
    if (order.payment.status === 'failed') setPhase('failed');
    if (order.payment.status === 'cancelled') setPhase('cancelled');
  }, [phase, order?.payment?.id, order?.payment?.status, paymentId]);

  // Succès : redirection automatique vers le suivi.
  useEffect(() => {
    if (!success) return;
    const id = setTimeout(() => router.replace(`/order/${code}`), 1500);
    return () => clearTimeout(id);
  }, [success, code]);

  const pay = async () => {
    if (!chosen) return;
    setBusy('pay');
    try {
      const r = await api.payOrder(code, chosen);
      setPaymentId(r.paymentId);
      setCheckoutUrl(r.checkoutUrl);
      if (r.checkoutUrl) {
        setPhase('waiting');
        await WebBrowser.openBrowserAsync(r.checkoutUrl);
        q.refresh();
      } else if (settings.demoPayments) {
        setPhase('demo');
      } else {
        throw new Error('Le lien de paiement est indisponible. Réessayez.');
      }
    } catch (e) {
      alertError(e);
    } finally {
      setBusy(null);
    }
  };

  const simulate = async (outcome: 'success' | 'failed') => {
    if (paymentId == null) return;
    setBusy(outcome);
    try {
      const o = await api.simulatePayment(paymentId, outcome);
      if (!o.paidAt) setPhase('failed');
    } catch (e) {
      alertError(e);
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (paymentId == null) { setPhase('cancelled'); return; }
    setBusy('cancel');
    try {
      const o = await api.cancelPayment(paymentId);
      if (!o.paidAt) setPhase('cancelled');
    } catch (e) {
      alertError(e);
    } finally {
      setBusy(null);
    }
  };

  const retry = () => { setPaymentId(null); setCheckoutUrl(null); setPhase('choose'); };

  // ── Rendu ──────────────────────────────────────────────

  if (!order) {
    if (q.loading) return <Screen><Header back title="Paiement" /><Loading /></Screen>;
    return (
      <Screen>
        <Header back title="Paiement" />
        <Empty
          icon="search"
          title={q.error ?? 'Commande introuvable.'}
          message="Vérifiez le code de votre commande ou réessayez le chargement."
          action={<Button title="Réessayer" full={false} onPress={q.refresh} />}
        />
      </Screen>
    );
  }

  const head = <Header back eyebrow={`Commande ${orderNo(order.number)}`} title="Paiement" />;

  if (order.status === 'cancelled') {
    return (
      <Screen>
        {head}
        <Empty
          icon="slash"
          title="Commande annulée"
          message="Cette commande ne peut plus être payée."
          action={<Button title="Retour au menu" full={false} onPress={() => router.replace('/')} />}
        />
      </Screen>
    );
  }

  if (phase === 'choose') {
    if (order.paidAt) return <Screen>{head}<Loading /></Screen>;
    const count = order.items.reduce((n, i) => n + i.quantity, 0);
    return (
      <Screen
        footer={
          <Button
            size="lg"
            title={`Payer ${money(order.total, c)}`}
            icon="lock"
            disabled={!chosen}
            loading={busy === 'pay'}
            onPress={pay}
          />
        }
      >
        {head}
        <Card style={st.amountCard}>
          <T variant="label">Montant à payer</T>
          <T style={st.amount}>{money(order.total, c)}</T>
          <T variant="small">Table {order.tableNumber} · {count} article{count > 1 ? 's' : ''}</T>
        </Card>

        <Section title="Méthode de paiement">
          {methods.length > 0 ? (
            <RadioList options={methods} value={chosen} onChange={setMethod} />
          ) : (
            <Notice
              tone="warning"
              title="Aucun paiement en ligne disponible"
              message="Adressez-vous à un serveur pour régler votre commande."
            />
          )}
        </Section>

        <Row gap={6} style={{ justifyContent: 'center' }}>
          <Feather name="shield" size={12} color={color.muted} />
          <T variant="caption">Paiement confirmé par le restaurant avant la préparation.</T>
        </Row>
      </Screen>
    );
  }

  return (
    <Screen>
      {head}
      {success ? (
        <Panel
          visual={<Badge icon="check" fg={color.success} bg={color.successSoft} />}
          title="Paiement confirmé"
          message={`Commande ${orderNo(order.number)} · Table ${order.tableNumber}. La cuisine a reçu votre commande.`}
        >
          <Button title="Voir ma commande" icon="arrow-right" onPress={() => router.replace(`/order/${code}`)} />
        </Panel>
      ) : phase === 'waiting' ? (
        <Panel
          visual={<Badge icon="clock" fg={color.inkSoft} bg={color.surfaceAlt} />}
          title="Vérification du paiement"
          message="Terminez votre paiement dans la page ouverte. Votre commande sera confirmée après vérification par le restaurant."
        >
          {q.error ? <Notice tone="warning" title="Vérification momentanément indisponible" message={q.error} /> : null}
          <Button title="Vérifier maintenant" icon="refresh-cw" loading={q.refreshing} onPress={q.refresh} />
          {checkoutUrl ? <Button title="Ouvrir la page de paiement" variant="secondary" disabled={busy !== null} onPress={async () => {
            try { await WebBrowser.openBrowserAsync(checkoutUrl); q.refresh(); } catch (e) { alertError(e); }
          }} /> : null}
          <Button title="Changer de méthode" variant="ghost" onPress={retry} />
          <TextLink title="Voir ma commande" onPress={() => router.replace(`/order/${code}`)} />
        </Panel>
      ) : phase === 'demo' && settings.demoPayments ? (
        <View>
          <Notice
            tone="info"
            icon="tool"
            title="Mode démonstration — aucun prestataire configuré"
            message="Choisissez l'issue du paiement pour tester le parcours."
          />
          <Card style={[st.amountCard, { marginTop: space.xl }]}>
            <T variant="label">Montant à payer</T>
            <T style={st.amount}>{money(order.total, c)}</T>
          </Card>
          <View style={{ gap: space.sm }}>
            <Button
              title="Simuler un paiement réussi"
              size="lg"
              icon="check"
              loading={busy === 'success'}
              disabled={busy !== null && busy !== 'success'}
              onPress={() => { simulate('success'); }}
            />
            <Button
              title="Simuler un échec"
              variant="secondary"
              loading={busy === 'failed'}
              disabled={busy !== null && busy !== 'failed'}
              onPress={() => { simulate('failed'); }}
            />
            <Button title="Annuler" variant="ghost" loading={busy === 'cancel'} disabled={busy !== null && busy !== 'cancel'} onPress={cancel} />
          </View>
        </View>
      ) : phase === 'failed' ? (
        <Panel
          visual={<Badge icon="x" fg={color.danger} bg={color.dangerSoft} />}
          title="Le paiement n'a pas abouti."
          message="Aucun montant n'a été validé. Vous pouvez réessayer ou choisir une autre méthode."
        >
          <Button title="Réessayer" icon="rotate-ccw" onPress={retry} />
          <View style={{ alignItems: 'center', marginTop: space.md }}>
            <TextLink title="Retour au menu" color={color.inkSoft} onPress={() => router.replace('/')} />
          </View>
        </Panel>
      ) : (
        <Panel
          visual={<Badge icon="pause" fg={color.inkSoft} bg={color.surfaceAlt} />}
          title="Le paiement a été annulé."
          message="Votre commande est conservée : vous pouvez la payer quand vous le souhaitez."
        >
          <Button title="Réessayer" icon="rotate-ccw" onPress={retry} />
          <View style={{ alignItems: 'center', marginTop: space.md }}>
            <TextLink title="Voir ma commande" color={color.inkSoft} onPress={() => router.replace(`/order/${code}`)} />
          </View>
        </Panel>
      )}
    </Screen>
  );
}

function Badge({ icon, fg, bg }: { icon: IconName; fg: string; bg: string }) {
  return (
    <View style={[st.badge, { backgroundColor: bg }]}>
      <Feather name={icon} size={38} color={fg} />
    </View>
  );
}

function Panel({ visual, title, message, children }: {
  visual: React.ReactNode; title: string; message?: string; children?: React.ReactNode;
}) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xxl }}>
      <View style={{ height: 96, justifyContent: 'center', marginBottom: space.xl }}>{visual}</View>
      <T variant="title" align="center">{title}</T>
      {message ? <T variant="small" align="center" style={{ marginTop: space.sm, maxWidth: 360 }}>{message}</T> : null}
      <View style={{ alignSelf: 'stretch', gap: space.sm, marginTop: space.xxl }}>{children}</View>
    </View>
  );
}

const st = StyleSheet.create({
  amountCard: { alignItems: 'center', paddingVertical: space.xxl, marginBottom: space.xl },
  amount: {
    fontFamily: font.display, fontSize: 52, lineHeight: 60, letterSpacing: -1, color: color.ink,
    marginVertical: space.sm, fontVariant: ['tabular-nums'],
  },
  badge: { width: 88, height: 88, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
