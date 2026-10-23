// Utilisateurs : rôles, création / édition, activation, réinitialisation d'accès, suppression.
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { api, useUsers } from '@/lib/data';
import { roleLabel, shortDate } from '@/lib/format';
import { useAuth } from '@/lib/session';
import type { Role, User } from '@/lib/types';
import {
  Button, Chips, confirmAsync, Field, IconButton, Notice, Pill, RadioList, Row, Sheet, T, useToast,
} from '@/ui';
import { color, font, radius, space } from '@/theme';
import { AdminPage, Avatar, FilterBar, plural, QueryState, SearchField, useDebounced } from '@/components/admin/AdminPage';
import { attempt, InlineSwitch } from '@/components/admin/Controls';
import { Column, DataTable } from '@/components/admin/DataTable';

type RoleKey = 'all' | Role;
const ROLES: Role[] = ['admin', 'waiter', 'kitchen', 'client'];

const roleTone: Record<Role, { fg: string; bg: string }> = {
  admin: { fg: color.onInk, bg: color.ink },
  waiter: { fg: color.info, bg: color.infoSoft },
  kitchen: { fg: color.warning, bg: color.warningSoft },
  client: { fg: color.inkSoft, bg: color.surfaceAlt },
};

const roleHint: Record<Role, string> = {
  admin: 'Accès complet : menu, stock, utilisateurs, paramètres',
  waiter: 'Commandes assistées, encaissement espèces, service',
  kitchen: 'Écran cuisine : préparation et signalements',
  client: 'Commande et paiement depuis le menu',
};

type Form = { name: string; email: string; phone: string; role: Role; password: string };
const BLANK: Form = { name: '', email: '', phone: '', role: 'waiter', password: '' };

const randomPassword = () => Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');

export default function AdminUsers() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const [role, setRole] = useState<RoleKey>('all');

  const q = useUsers({ role: role === 'all' ? undefined : role, q: search || undefined });
  const everyone = useUsers();

  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [form, setForm] = useState<Form>(BLANK);
  const [saving, setSaving] = useState(false);
  const [temp, setTemp] = useState<{ name: string; password: string } | null>(null);

  const count = (r: RoleKey) => (everyone.data ?? []).filter((u) => r === 'all' || u.role === r).length;

  const openNew = () => { setForm({ ...BLANK, password: randomPassword() }); setEditing('new'); };
  const openEdit = (u: User) => {
    setForm({ name: u.name, email: u.email ?? '', phone: u.phone ?? '', role: u.role, password: '' });
    setEditing(u);
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    const ok = await attempt(async () => {
      if (editing === 'new') {
        await api.createUser({
          name: form.name.trim(), email: form.email.trim() || undefined, phone: form.phone.trim() || undefined,
          role: form.role, password: form.password,
        });
      } else {
        await api.updateUser(editing.id, { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), role: form.role });
      }
      return true;
    });
    setSaving(false);
    if (!ok) return;
    toast(editing === 'new' ? `Compte de ${form.name.trim()} créé` : 'Utilisateur mis à jour');
    if (editing === 'new') setTemp({ name: form.name.trim(), password: form.password });
    setEditing(null);
  };

  const setActive = (u: User, active: boolean) =>
    attempt(async () => {
      await api.updateUser(u.id, { active });
      toast(active ? `${u.name} réactivé` : `${u.name} désactivé`, 'info');
    });

  const reset = async (u: User) => {
    const ok = await confirmAsync(
      `Réinitialiser l'accès de ${u.name} ?`,
      "Un mot de passe temporaire remplace l'actuel. Communiquez-le à l'utilisateur.",
      'Réinitialiser',
    );
    if (!ok) return;
    const r = await attempt(() => api.resetPassword(u.id));
    if (r) setTemp({ name: u.name, password: r.temporaryPassword });
  };

  const remove = async (u: User) => {
    const ok = await confirmAsync(`Supprimer le compte de ${u.name} ?`, 'Cette action est définitive. Préférez la désactivation pour conserver l’historique.', 'Supprimer', true);
    if (!ok) return;
    await attempt(async () => { await api.deleteUser(u.id); toast('Utilisateur supprimé'); });
  };

  const columns: Column<User>[] = [
    {
      key: 'name', label: 'Utilisateur', flex: 2, render: (u) => (
        <Row gap={space.md} style={{ minWidth: 0 }}>
          <Avatar name={u.name} size={36} tone={u.role === 'admin' ? 'ink' : 'alt'} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong" numberOfLines={1} color={u.active ? color.ink : color.muted}>
              {u.name}{u.id === me?.id ? ' (vous)' : ''}
            </T>
            <T variant="caption" numberOfLines={1}>{u.email ?? u.phone ?? '—'}</T>
          </View>
        </Row>
      ),
    },
    { key: 'role', label: 'Rôle', width: 120, render: (u) => <Pill label={roleLabel[u.role]} fg={roleTone[u.role].fg} bg={roleTone[u.role].bg} size="sm" /> },
    { key: 'phone', label: 'Téléphone', width: 140, hideCompact: true, render: (u) => u.phone ?? '—' },
    { key: 'since', label: 'Créé le', width: 110, render: (u) => shortDate(u.createdAt) },
    {
      key: 'active', label: 'Actif', width: 100, render: (u) => (
        <InlineSwitch
          value={u.active}
          onChange={(v) => setActive(u, v)}
          label={u.active ? 'Actif' : 'Inactif'}
          showLabel
          disabled={u.id === me?.id}
        />
      ),
    },
    {
      key: 'actions', label: '', width: 148, align: 'right', render: (u) => (
        <Row gap={space.sm}>
          <IconButton icon="edit-2" label={`Modifier ${u.name}`} size={36} onPress={() => openEdit(u)} />
          <IconButton icon="key" label={`Réinitialiser l'accès de ${u.name}`} size={36} onPress={() => reset(u)} />
          {u.id !== me?.id ? <IconButton icon="trash-2" label={`Supprimer ${u.name}`} size={36} onPress={() => remove(u)} /> : null}
        </Row>
      ),
    },
  ];

  const isNew = editing === 'new';
  const self = editing !== null && editing !== 'new' && editing.id === me?.id;
  const invalid = !form.name.trim() || (!form.email.trim() && !form.phone.trim()) || (isNew && form.password.length < 6);

  return (
    <AdminPage
      eyebrow="Équipe et clients"
      title="Utilisateurs"
      subtitle={q.data ? plural(q.data.length, 'compte', 'comptes') : undefined}
      actions={<Button title="Nouvel utilisateur" icon="user-plus" size="sm" full={false} onPress={openNew} />}
    >
      <FilterBar>
        <SearchField value={text} onChange={setText} placeholder="Nom, email ou téléphone" />
      </FilterBar>
      <Chips<RoleKey>
        style={{ marginBottom: space.lg }}
        value={role}
        onChange={setRole}
        options={[
          { key: 'all', label: 'Tous', count: count('all') },
          { key: 'admin', label: 'Admins', count: count('admin') },
          { key: 'waiter', label: 'Serveurs', count: count('waiter') },
          { key: 'kitchen', label: 'Cuisine', count: count('kitchen') },
          { key: 'client', label: 'Clients', count: count('client') },
        ]}
      />

      <QueryState q={q} empty={{ icon: 'users', title: 'Aucun utilisateur', message: 'Aucun compte ne correspond à ces critères.' }}>
        {(list) => <DataTable columns={columns} rows={list} rowKey={(u) => u.id} onPressRow={openEdit} rowLabel={(u) => `Modifier ${u.name}`} />}
      </QueryState>

      <Sheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={isNew ? 'Nouvel utilisateur' : 'Modifier'}
        footer={<Button title={isNew ? 'Créer le compte' : 'Enregistrer'} size="lg" disabled={invalid} loading={saving} onPress={save} />}
      >
        <Field label="Nom complet" value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} placeholder="ex. Paul Kabeya" maxLength={80} />
        <Field
          label="Email"
          value={form.email}
          onChangeText={(email) => setForm((f) => ({ ...f, email }))}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="nom@exemple.com"
        />
        <Field
          label="Téléphone"
          value={form.phone}
          onChangeText={(phone) => setForm((f) => ({ ...f, phone }))}
          keyboardType="phone-pad"
          placeholder="+243 …"
          hint="Email ou téléphone : au moins l'un des deux sert d'identifiant."
        />
        <T variant="label" style={{ marginBottom: space.md }}>Rôle</T>
        {self ? (
          <View style={{ marginBottom: space.lg }}>
            <Notice tone="info" title="Votre propre rôle ne peut pas être modifié." />
          </View>
        ) : (
          <View style={{ marginBottom: space.lg }}>
            <RadioList<Role>
              value={form.role}
              onChange={(r) => setForm((f) => ({ ...f, role: r }))}
              options={ROLES.map((r) => ({ key: r, label: roleLabel[r], hint: roleHint[r] }))}
            />
          </View>
        )}
        {isNew ? (
          <Field
            label="Mot de passe initial"
            value={form.password}
            onChangeText={(password) => setForm((f) => ({ ...f, password }))}
            autoCapitalize="none"
            autoCorrect={false}
            error={form.password && form.password.length < 6 ? '6 caractères minimum.' : null}
            hint="Généré automatiquement ; il sera affiché après la création."
          />
        ) : null}
      </Sheet>

      <Sheet
        visible={!!temp}
        onClose={() => setTemp(null)}
        title="Accès temporaire"
        footer={<Button title="J'ai noté le mot de passe" size="lg" onPress={() => setTemp(null)} />}
      >
        {temp ? (
          <View>
            <T variant="body" style={{ marginBottom: space.lg }}>Mot de passe de {temp.name} :</T>
            <View style={{ backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.line, padding: space.xl, alignItems: 'center' }}>
              <Text selectable style={{ fontFamily: font.semibold, fontSize: 26, letterSpacing: 3, color: color.ink }}>{temp.password}</Text>
            </View>
            <T variant="small" style={{ marginTop: space.lg }}>
              Communiquez-le en main propre. Il ne sera plus affiché après fermeture.
            </T>
          </View>
        ) : null}
      </Sheet>
    </AdminPage>
  );
}
