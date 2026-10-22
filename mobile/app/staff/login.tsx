import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { api } from '@/lib/api';
import { homeFor, useAuth, useRestaurant } from '@/lib/session';
import { Button, Field, Notice, Screen, Sheet, Spacer, T, TextLink } from '@/ui';
import { color, space } from '@/theme';

export default function StaffLogin() {
  const { user, ready, login, logout } = useAuth();
  const { settings } = useRestaurant();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);

  // Déjà connecté avec un compte du personnel : direct vers son espace.
  if (ready && user && user.role !== 'client' && !busy) return <Redirect href={homeFor(user.role)} />;

  const submit = async () => {
    if (!identifier.trim() || !password) {
      setError('Renseignez votre identifiant et votre mot de passe.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const u = await login(identifier.trim(), password);
      if (u.role === 'client') {
        await logout();
        setError("Ce compte n'a pas accès à l'espace personnel.");
        setBusy(false);
        return;
      }
      router.replace(homeFor(u.role)); // busy reste vrai : évite une double redirection
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
      setBusy(false);
    }
  };

  return (
    <Screen contentStyle={{ maxWidth: 440, flexGrow: 1, justifyContent: 'center' }}>
      <View style={{ paddingVertical: space.xxl }}>
        <T variant="label" style={{ marginBottom: space.sm }}>Espace personnel</T>
        <T variant="display">{settings.restaurantName}</T>
        <T variant="small" style={{ marginTop: space.sm }}>Service en salle, cuisine et administration.</T>
      </View>

      {error ? <View style={{ marginBottom: space.lg }}><Notice tone="danger" title={error} /></View> : null}

      <Field
        label="Email ou téléphone"
        icon="user"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        keyboardType="email-address"
        returnKeyType="next"
      />
      <Field
        label="Mot de passe"
        icon="lock"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button title="Se connecter" size="lg" loading={busy} onPress={submit} />
      <Spacer size={space.xl} />
      <View style={{ alignItems: 'center', gap: space.xl }}>
        <TextLink title="Mot de passe oublié ?" onPress={() => setForgotOpen(true)} />
        <TextLink title="Menu client" icon="arrow-right" color={color.inkSoft} onPress={() => router.replace('/')} />
      </View>

      <ForgotSheet visible={forgotOpen} onClose={() => setForgotOpen(false)} initial={identifier} />
    </Screen>
  );
}

function ForgotSheet({ visible, onClose, initial }: { visible: boolean; onClose: () => void; initial: string }) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (visible) setValue(initial); }, [visible, initial]);

  const close = () => { setSent(false); setError(null); onClose(); };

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
      visible={visible}
      onClose={close}
      title="Mot de passe oublié"
      footer={sent
        ? <Button title="Fermer" variant="secondary" onPress={close} />
        : <Button title="Envoyer la demande" loading={busy} onPress={send} />}
    >
      {sent ? (
        <Notice
          tone="success"
          title="Demande envoyée"
          message="Contactez votre administrateur : il vous communiquera un mot de passe temporaire."
        />
      ) : (
        <>
          <Notice
            tone="info"
            title="Contactez votre administrateur"
            message="Les comptes du personnel sont gérés par l'administrateur du restaurant. Votre demande lui sera transmise."
          />
          <Spacer size={space.xl} />
          <Field
            label="Email ou téléphone"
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
