// Outils communs aux espaces personnel (serveur, cuisine, admin).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { useNotificationFeed } from '../lib/data';
import { ago } from '../lib/format';
import { useAuth } from '../lib/session';
import { local } from '../lib/storage';
import { storageKey } from '../lib/config';
import type { AppNotification, NotificationType, Role } from '../lib/types';
import { Empty, IconButton, IconName, Loading, Sheet, T } from '../ui';
import { color, space } from '../theme';

/** Protège un espace : redirige vers la connexion personnel si le rôle ne convient pas. */
export function StaffGate({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <View style={{ flex: 1, backgroundColor: color.bg }}><Loading /></View>;
  if (!user || !roles.includes(user.role)) return <Redirect href="/staff/login" />;
  return <>{children}</>;
}

const notifIcon: Record<NotificationType, IconName> = {
  new_order: 'inbox',
  new_assisted: 'user-plus',
  order_ready: 'bell',
  table_changed: 'map-pin',
  order_late: 'clock',
  item_issue: 'alert-triangle',
};

/**
 * Notifications du rôle courant, réactives (store partagé).
 * `onNew` est appelé avec les notifications arrivées depuis le dernier passage (son, toast…).
 */
export function useNotifications(onNew?: (fresh: AppNotification[]) => void) {
  const { user } = useAuth();
  const key = storageKey(`notif.seen.${user?.id ?? 0}`);
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const newest = useRef<string | null>(null);
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;

  useEffect(() => { local.get<string | null>(key, null).then(setSeenAt); }, [key]);
  useEffect(() => { newest.current = null; }, [key]);

  const q = useNotificationFeed();

  useEffect(() => {
    const list = q.data;
    if (!list?.length) return;
    const top = list[0].createdAt;
    if (newest.current && top > newest.current) {
      onNewRef.current?.(list.filter((n) => n.createdAt > newest.current!));
    }
    newest.current = top;
  }, [q.data]);

  const items = q.data ?? [];
  const unread = seenAt ? items.filter((n) => n.createdAt > seenAt).length : items.length;
  const markSeen = useCallback(() => {
    const top = items[0]?.createdAt ?? new Date().toISOString();
    setSeenAt(top);
    local.set(key, top);
  }, [items, key]);

  return { items, unread, markSeen };
}

/** Cloche + feuille de notifications. */
export function NotificationsBell({ onOpenOrder, onNew }: {
  onOpenOrder?: (orderId: number) => void; onNew?: (fresh: AppNotification[]) => void;
}) {
  const { items, unread, markSeen } = useNotifications(onNew);
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon="bell" label="Notifications" badge={unread} onPress={() => { setOpen(true); markSeen(); }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Notifications">
        {items.length === 0 ? <Empty icon="bell" title="Rien de nouveau" message="Les alertes apparaîtront ici." /> : (
          <View style={{ gap: space.sm }}>
            {items.map((n) => (
              <Pressable
                key={n.id}
                disabled={!n.orderId || !onOpenOrder}
                onPress={() => { setOpen(false); onOpenOrder?.(n.orderId!); }}
                style={({ pressed }) => [
                  { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderBottomWidth: 0.5, borderBottomColor: color.line },
                  pressed && { opacity: 0.6 },
                ]}
              >
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name={notifIcon[n.type]} size={16} color={n.type === 'order_late' || n.type === 'item_issue' ? color.danger : color.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <T variant="body">{n.message}</T>
                  <T variant="caption">{ago(n.createdAt)}</T>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Sheet>
    </>
  );
}

/** Horloge qui se met à jour chaque minute (temps écoulés). */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
