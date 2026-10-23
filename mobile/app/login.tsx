// Connexion client (aussi utilisable par le personnel : redirection selon le rôle).
import React, { useState } from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { PasswordField } from '@/components/client/PasswordField';
import { api } from '@/lib/data';
import { homeFor, useAuth } from '@/lib/session';
import { Button, Card, Divider, Field, Header, Notice, Row, Screen, Sheet, T, TextLink, useToast } from '@/ui';
import { color, space } from '@/theme';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function LoginScreen() {
  const { login } = useAuth();
  const toast = useToast();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);

  const submit = async () => {
    if (!identifier.trim() || !password) {
      setError('Renseignez votre email ou téléphone et votre mot de passe.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const u = await login(identifier.trim(), password);
      if (u.role !== 'client') {
        router.replace(homeFor(u.role));
      } else {
        toast(`Bonjour, ${u.name.split(' ')[0]}`);
        leave();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header back eyebrow="Bon retour" title="Connexion" subtitle="Retrouvez vos commandes, vos favoris et vos factures." />

      {error ? <View style={{ marginBottom: space.xl }}><Notice tone="danger" title={error} /></View> : null}

      <Field
        label="Email ou téléphone"
        icon="user"
        value={identifier}
        onChangeText={setIdentifier}
        placeholder="vous@exemple.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
      />
      <PasswordField
        value={password}
        onChangeText={setPassword}
        placeholder="Votre mot de passe"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        style={{ marginBottom: space.md }}
      />
      <View style={{ alignItems: 'flex-end', marginBottom: space.xl }}>
        <TextLink title="Mot de passe oublié ?" color={color.inkSoft} onPress={() => setForgot(true)} />
      </View>

      <Button title="Se connecter" size="lg" loading={busy} onPress={submit} />

      <Row gap={space.sm} style={{ justifyContent: 'center', marginTop: space.xl }}>
        <T variant="small">Pas encore de compte ?</T>
        <TextLink title="Créer un compte" onPress={() => router.replace('/register')} />
      </Row>

      <Divider style={{ marginVertical: space.xxl }} />

      <Card tone="alt">
        <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
          <Feather name="coffee" size={18} color={color.accent} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">La connexion n'est pas obligatoire pour commander.</T>
            <T variant="small" style={{ marginTop: 2, marginBottom: space.md }}>
              Consultez le menu, commandez et payez directement depuis votre table.
            </T>
            <TextLink title="Continuer sans compte" icon="arrow-right" onPress={leave} />
          </View>
        </Row>
      </Card>

      {/* Montée à l'ouverture : l'état repart de zéro à chaque fois. */}
      {forgot ? <ForgotSheet onClose={() => setForgot(false)} initial={identifier.trim()} /> : null}
    </Screen>
  );
}

function ForgotSheet({ onClose, initial }: { onClose: () => void; initial: string }) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!value.trim()) { setError('Indiquez votre email ou téléphone.'); return; }
    setBusy(true);
    setError(null);
    try {
      await api.forgotPassword(value.trim());
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Envoi impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Mot de passe oublié"
      footer={sent
        ? <Button title="Fermer" variant="secondary" onPress={onClose} />
        : <Button title="Recevoir les instructions" size="lg" loading={busy} onPress={send} />}
    >
      {sent ? (
        <Notice
          tone="success"
          title="Demande envoyée"
          message="Si un compte correspond, vous recevrez les instructions pour choisir un nouveau mot de passe."
        />
      ) : (
        <>
          <T variant="small" style={{ marginBottom: space.xl }}>
            Indiquez l'email ou le téléphone de votre compte. Nous vous enverrons de quoi le réinitialiser.
          </T>
          <Field
            label="Email ou téléphone"
            icon="user"
            value={value}
            onChangeText={setValue}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            error={error}
          />
        </>
      )}
    </Sheet>
  );
}
