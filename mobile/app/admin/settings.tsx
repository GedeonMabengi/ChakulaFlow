// Paramètres : restaurant, finance, paiement, règles de commande, notifications, permissions.
// Les changements s'appliquent partout dès l'enregistrement (menu client, TVA, nom du restaurant).
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { api, useSettings } from '@/lib/data';
import type { Settings } from '@/lib/types';
import { Button, Field, Notice, Row, T, TextLink, Toggle, useToast } from '@/ui';
import { color, radius, space } from '@/theme';
import { AdminPage, Grid, Panel, QueryState } from '@/components/admin/AdminPage';
import { attempt, pickImage } from '@/components/admin/Controls';

type Draft = {
  restaurantName: string; address: string; phone: string; email: string; hours: string; logoUrl: string | null;
  currency: string; currencyCode: string; vat: string;
  paymentMethods: Settings['paymentMethods'];
  lateMinutes: string;
  rules: Omit<Settings['rules'], 'lateMinutes'>;
  notifications: Settings['notifications'];
};

const toDraft = (s: Settings): Draft => ({
  restaurantName: s.restaurantName, address: s.address, phone: s.phone, email: s.email, hours: s.hours, logoUrl: s.logoUrl,
  currency: s.currency, currencyCode: s.currencyCode,
  vat: String(Math.round(s.vatRate * 10000) / 100).replace('.', ','),
  paymentMethods: { ...s.paymentMethods },
  lateMinutes: String(s.rules.lateMinutes),
  rules: {
    allowCancelBeforePreparation: s.rules.allowCancelBeforePreparation,
    waiterCanCancel: s.rules.waiterCanCancel,
    waiterCanServeWithoutQr: s.rules.waiterCanServeWithoutQr,
    allowTableChangeUntilServed: s.rules.allowTableChangeUntilServed,
  },
  notifications: { ...s.notifications },
});

export default function AdminSettings() {
  const q = useSettings();
  if (q.data) return <SettingsForm settings={q.data} />;
  return (
    <AdminPage eyebrow="Configuration" title="Paramètres">
      <QueryState q={q}>{() => null}</QueryState>
    </AdminPage>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const toast = useToast();
  const [d, setD] = useState<Draft>(() => toDraft(settings));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const base = toDraft(settings);
  const dirty = JSON.stringify(base) !== JSON.stringify(d);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setPay = (k: keyof Draft['paymentMethods'], v: boolean) => setD((x) => ({ ...x, paymentMethods: { ...x.paymentMethods, [k]: v } }));
  const setRule = (k: keyof Draft['rules'], v: boolean) => setD((x) => ({ ...x, rules: { ...x.rules, [k]: v } }));
  const setNotif = (k: keyof Draft['notifications'], v: boolean) => setD((x) => ({ ...x, notifications: { ...x.notifications, [k]: v } }));

  const validate = () => {
    const e: Record<string, string> = {};
    const vat = parseFloat(d.vat.replace(',', '.'));
    const late = /^\d+$/.test(d.lateMinutes.trim()) ? parseInt(d.lateMinutes.trim(), 10) : NaN;
    if (!d.restaurantName.trim()) e.restaurantName = 'Le nom du restaurant est requis.';
    if (!d.currency.trim()) e.currency = 'Symbole requis.';
    if (!/^[A-Za-z]{3}$/.test(d.currencyCode.trim())) e.currencyCode = 'Code ISO à 3 lettres (USD, CDF, XOF…).';
    if (!d.vat.trim() || Number.isNaN(vat) || vat < 0 || vat > 100) e.vat = 'Entre 0 et 100 %.';
    if (Number.isNaN(late) || late < 1 || late > 600) e.lateMinutes = 'Entre 1 et 600 minutes.';
    if (d.email.trim() && !/^\S+@\S+\.\S+$/.test(d.email.trim())) e.email = 'Email invalide.';
    setErrors(e);
    return Object.keys(e).length ? null : { vat, late };
  };

  const save = async () => {
    const v = validate();
    if (!v) return;
    setSaving(true);
    const saved = await attempt(() =>
      api.updateSettings({
        restaurantName: d.restaurantName.trim(), address: d.address.trim(), phone: d.phone.trim(), email: d.email.trim(),
        hours: d.hours.trim(), logoUrl: d.logoUrl,
        currency: d.currency.trim(), currencyCode: d.currencyCode.trim().toUpperCase(),
        vatRate: Math.round(v.vat * 100) / 10000,
        paymentMethods: d.paymentMethods,
        rules: { ...d.rules, lateMinutes: v.late },
        notifications: d.notifications,
      }));
    setSaving(false);
    if (!saved) return;
    // Repart des valeurs enregistrées (espaces retirés, « usd » -> « USD »…).
    setD(toDraft(saved));
    toast('Paramètres enregistrés');
  };

  const chooseLogo = async () => {
    setUploading(true);
    const url = await attempt(pickImage);
    setUploading(false);
    if (url) set('logoUrl', url);
  };

  const clientMethods = d.paymentMethods.mobile_money || d.paymentMethods.card;

  return (
    <AdminPage
      eyebrow="Configuration"
      title="Paramètres"
      subtitle="Les changements s'appliquent immédiatement à tous les écrans."
      footer={
        <Row gap={space.sm} style={{ justifyContent: 'flex-end' }}>
          {dirty ? <Button title="Annuler" variant="ghost" full={false} onPress={() => { setD(base); setErrors({}); }} /> : null}
          <Button
            title={dirty ? 'Enregistrer' : 'Aucune modification'}
            icon={dirty ? 'check' : undefined}
            full={false}
            disabled={!dirty}
            loading={saving}
            onPress={save}
          />
        </Row>
      }
    >
      <Grid min={380}>
        <View style={{ gap: space.lg }}>
          <Panel title="Restaurant">
            <Row gap={space.lg} style={{ marginBottom: space.lg }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={d.logoUrl ? 'Changer le logo' : 'Choisir un logo'}
                onPress={chooseLogo}
                disabled={uploading}
                style={({ pressed }) => [st.logo, pressed && { opacity: 0.7 }]}
              >
                {d.logoUrl
                  ? <Image source={{ uri: d.logoUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  : <Feather name={uploading ? 'loader' : 'image'} size={20} color={color.muted} />}
              </Pressable>
              <View style={{ flex: 1, gap: space.xs }}>
                <T variant="bodyStrong">Logo</T>
                <Row gap={space.lg}>
                  <TextLink title={uploading ? 'Envoi…' : d.logoUrl ? 'Changer' : 'Choisir une image'} onPress={chooseLogo} />
                  {d.logoUrl ? <TextLink title="Retirer" color={color.muted} onPress={() => set('logoUrl', null)} /> : null}
                </Row>
              </View>
            </Row>
            <Field label="Nom du restaurant" value={d.restaurantName} onChangeText={(v) => set('restaurantName', v)} error={errors.restaurantName} maxLength={80} />
            <Field label="Adresse" value={d.address} onChangeText={(v) => set('address', v)} />
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Field label="Téléphone" value={d.phone} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" style={{ flex: 1 }} />
              <Field
                label="Email"
                value={d.email}
                onChangeText={(v) => set('email', v)}
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.email}
                style={{ flex: 1 }}
              />
            </Row>
            <Field label="Horaires" value={d.hours} onChangeText={(v) => set('hours', v)} placeholder="ex. Lun–Dim · 11h–23h" style={{ marginBottom: 0 }} />
          </Panel>

          <Panel title="Finance">
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Field label="Symbole" value={d.currency} onChangeText={(v) => set('currency', v)} error={errors.currency} maxLength={5} style={{ flex: 1 }} />
              <Field
                label="Code ISO"
                value={d.currencyCode}
                onChangeText={(v) => set('currencyCode', v)}
                autoCapitalize="characters"
                maxLength={3}
                error={errors.currencyCode}
                style={{ flex: 1 }}
              />
              <Field label="TVA (%)" value={d.vat} onChangeText={(v) => set('vat', v)} keyboardType="decimal-pad" error={errors.vat} style={{ flex: 1 }} />
            </Row>
            <T variant="caption">
              La TVA s'applique aux nouvelles commandes ; les commandes existantes gardent leur taux. Le code ISO est transmis au prestataire de paiement.
            </T>
          </Panel>

          <Panel title="Paiement">
            <Toggle value={d.paymentMethods.mobile_money} onChange={(v) => setPay('mobile_money', v)} label="Mobile Money" hint="Paiement en ligne par le client (CinetPay)" />
            <Toggle value={d.paymentMethods.card} onChange={(v) => setPay('card', v)} label="Carte bancaire" hint="Paiement en ligne par le client (CinetPay)" />
            <Toggle value={d.paymentMethods.cash} onChange={(v) => setPay('cash', v)} label="Espèces" hint="Encaissement par le serveur, monnaie calculée" />
            <Toggle value={d.paymentMethods.other} onChange={(v) => setPay('other', v)} label="Autre" hint="Terminal externe, bon, etc. (serveur)" />
            <View style={{ marginTop: space.md, gap: space.md }}>
              {!clientMethods ? (
                <Notice tone="warning" title="Aucun paiement en ligne" message="Les clients ne pourront pas payer depuis leur téléphone : seules les commandes assistées seront encaissées." />
              ) : null}
              <Notice
                tone="info"
                icon="info"
                title="Phase locale : paiements simulés"
                message="CinetPay n'est pas configuré. L'écran de paiement client propose une simulation (réussi / échoué) ; aucun débit réel n'a lieu."
              />
            </View>
          </Panel>
        </View>

        <View style={{ gap: space.lg }}>
          <Panel title="Commandes">
            <Field
              label="Délai avant retard (min)"
              value={d.lateMinutes}
              onChangeText={(v) => set('lateMinutes', v)}
              keyboardType="number-pad"
              error={errors.lateMinutes}
              hint="Une commande prête non servie après ce délai déclenche une alerte."
            />
            <Toggle
              value={d.rules.allowCancelBeforePreparation}
              onChange={(v) => setRule('allowCancelBeforePreparation', v)}
              label="Annulation serveur avant préparation uniquement"
              hint="Une fois la préparation commencée, seul un administrateur peut annuler."
            />
            <Toggle
              value={d.rules.allowTableChangeUntilServed}
              onChange={(v) => setRule('allowTableChangeUntilServed', v)}
              label="Changement de table jusqu'au service"
              hint="Sinon, le client ne peut plus changer de table une fois la commande prête."
            />
          </Panel>

          <Panel title="Notifications">
            <Toggle value={d.notifications.waiter} onChange={(v) => setNotif('waiter', v)} label="Serveurs" hint="Commandes prêtes, changements de table, problèmes cuisine" />
            <Toggle value={d.notifications.kitchen} onChange={(v) => setNotif('kitchen', v)} label="Cuisine" hint="Nouvelles commandes payées" />
            <Toggle value={d.notifications.kitchenSound} onChange={(v) => setNotif('kitchenSound', v)} label="Son en cuisine" hint="Signal sonore à chaque nouvelle commande" />
            <Toggle value={d.notifications.client} onChange={(v) => setNotif('client', v)} label="Clients" hint="Suivi de commande (prête, servie)" />
          </Panel>

          <Panel title="Utilisateurs et permissions" action={<TextLink title="Gérer les comptes" onPress={() => router.push('/admin/users')} />}>
            <Toggle
              value={d.rules.waiterCanCancel}
              onChange={(v) => setRule('waiterCanCancel', v)}
              label="Les serveurs peuvent annuler"
              hint="Avec raison obligatoire ; le stock est remis et le paiement remboursé."
            />
            <Toggle
              value={d.rules.waiterCanServeWithoutQr}
              onChange={(v) => setRule('waiterCanServeWithoutQr', v)}
              label="Service sans scan du QR"
              hint="Le serveur peut confirmer le service manuellement (client sans téléphone)."
            />
            <View style={st.perms}>
              <Perm role="Admin" text="Tout : menu, stock, tables, utilisateurs, paiements, paramètres." />
              <Perm role="Serveur" text="Commandes assistées, encaissement, changement de table, service." />
              <Perm role="Cuisine" text="Préparation et signalements. Aucune donnée client ni financière." />
              <Perm role="Client" text="Commande, paiement et suivi de ses propres commandes." last />
            </View>
          </Panel>
        </View>
      </Grid>
    </AdminPage>
  );
}

function Perm({ role, text, last }: { role: string; text: string; last?: boolean }) {
  return (
    <View style={[st.perm, !last && st.sep]}>
      <T variant="bodyStrong" style={{ width: 76 }}>{role}</T>
      <T variant="small" style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

const st = StyleSheet.create({
  logo: {
    width: 64, height: 64, borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surfaceAlt,
    alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong,
  },
  perms: { marginTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  perm: { flexDirection: 'row', gap: space.md, paddingVertical: space.md },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
});
