import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { api, DEMO_ACCOUNTS } from '@/lib/data';
import { roleLabel } from '@/lib/format';
import { homeFor, useAuth, useRestaurant } from '@/lib/session';
import { Button, Field, Notice, Screen, Section, Sheet, Spacer, T, tap, TextLink } from '@/ui';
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

  const submit = () => signIn(identifier.trim(), password);

  const signIn = async (id: string, pw: string) => {
    if (!id || !pw) {
      setError('Renseignez votre identifiant et votre mot de passe.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const u = await login(id, pw);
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

      {DEMO_ACCOUNTS.length > 0 ? <Section title="Comptes de démo" style={{ marginTop: space.xxl }}>
        <T variant="caption" style={{ marginBottom: space.sm }}>Touchez un compte pour vous connecter directement.</T>
        {DEMO_ACCOUNTS.filter((a) => a.role !== 'client').map((a) => (
          <Pressable
            key={a.email}
            accessibilityRole="button"
            accessibilityLabel={`Se connecter en tant que ${roleLabel[a.role]}`}
            disabled={busy}
            onPress={() => { tap(); setIdentifier(a.email); setPassword(a.password); signIn(a.email, a.password); }}
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, borderTopWidth: 0.5, borderTopColor: color.line },
              pressed && { opacity: 0.6 },
            ]}
          >
            <T variant="bodyStrong" style={{ width: 72 }}>{roleLabel[a.role]}</T>
            <T variant="small" style={{ flex: 1 }} numberOfLines={1}>{a.email}</T>
            <Feather name="log-in" size={16} color={color.muted} />
          </Pressable>
        ))}
      </Section> : null}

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
