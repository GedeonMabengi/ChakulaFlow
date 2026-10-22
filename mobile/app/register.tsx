// Inscription client : le compte est facultatif, il apporte l'historique, les favoris et les factures.
import React, { useState } from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { PasswordField } from '@/components/client/PasswordField';
import { useAuth } from '@/lib/session';
import { Button, Card, Field, Header, IconName, Notice, Row, Screen, T, TextLink, useToast } from '@/ui';
import { color, space } from '@/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ().-]{8,20}$/;

const PERKS: { icon: IconName; text: string }[] = [
  { icon: 'list', text: 'Vos commandes, sur tous vos appareils' },
  { icon: 'star', text: 'Vos plats favoris' },
  { icon: 'file-text', text: 'Vos factures, à tout moment' },
];

export default function RegisterScreen() {
  const { register } = useAuth();
  const toast = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const p = phone.trim();
  const m = email.trim();
  const errors = {
    name: name.trim().length < 2 ? 'Indiquez votre nom.' : null,
    phone: p && !PHONE.test(p) ? 'Numéro de téléphone invalide.' : null,
    email: m && !EMAIL.test(m) ? 'Adresse email invalide.'
      : !p && !m ? 'Indiquez au moins un téléphone ou un email.' : null,
    password: password.length < 6 ? 'Au moins 6 caractères.' : null,
    confirm: confirm !== password ? 'Les mots de passe ne correspondent pas.' : null,
  };
  const valid = Object.values(errors).every((e) => e === null);
  const show = (e: string | null) => (submitted ? e : null);

  const submit = async () => {
    setSubmitted(true);
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const u = await register({ name: name.trim(), phone: p || undefined, email: m || undefined, password });
      toast(`Bienvenue, ${u.name.split(' ')[0]}`);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Inscription impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header back eyebrow="Nouveau compte" title="Inscription" subtitle="Quelques informations, et c'est tout." />

      <Card tone="alt" style={{ marginBottom: space.xl }}>
        <T variant="label" style={{ marginBottom: space.md }}>Avec un compte</T>
        <View style={{ gap: space.sm }}>
          {PERKS.map((k) => (
            <Row key={k.icon} gap={space.md}>
              <Feather name={k.icon} size={15} color={color.accent} />
              <T variant="body">{k.text}</T>
            </Row>
          ))}
        </View>
      </Card>

      {error ? <View style={{ marginBottom: space.xl }}><Notice tone="danger" title={error} /></View> : null}

      <Field
        label="Nom"
        icon="user"
        value={name}
        onChangeText={setName}
        placeholder="Jean Mukendi"
        autoComplete="name"
        textContentType="name"
        error={show(errors.name)}
      />
      <Field
        label="Téléphone"
        icon="phone"
        value={phone}
        onChangeText={setPhone}
        placeholder="+243 …"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        error={show(errors.phone)}
      />
      <Field
        label="Email"
        icon="mail"
        value={email}
        onChangeText={setEmail}
        placeholder="vous@exemple.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        hint="Téléphone ou email : au moins l'un des deux."
        error={show(errors.email)}
      />
      <PasswordField
        value={password}
        onChangeText={setPassword}
        placeholder="6 caractères minimum"
        autoComplete="new-password"
        textContentType="newPassword"
        error={show(errors.password)}
      />
      <PasswordField
        label="Confirmation du mot de passe"
        value={confirm}
        onChangeText={setConfirm}
        placeholder="Répétez le mot de passe"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
        error={show(errors.confirm)}
      />

      <Button title="Créer mon compte" size="lg" loading={busy} onPress={submit} style={{ marginTop: space.sm }} />

      <Row gap={space.sm} style={{ justifyContent: 'center', marginTop: space.xl }}>
        <T variant="small">Déjà un compte ?</T>
        <TextLink title="Se connecter" onPress={() => router.replace('/login')} />
      </Row>
    </Screen>
  );
}
