// Temps écoulé en cuisine : neutre, puis ambre, puis rouge.
import React from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { T } from '@/ui';
import { color, font, radius, space } from '@/theme';

/** Seuils (min) depuis la réception de la commande. */
export const KITCHEN_WARN_MIN = 10;
export const KITCHEN_LATE_MIN = 20;

export const elapsedTone = (min: number) =>
  min > KITCHEN_LATE_MIN
    ? { fg: color.danger, bg: color.dangerSoft, late: true }
    : min >= KITCHEN_WARN_MIN
      ? { fg: color.warning, bg: color.warningSoft, late: false }
      : { fg: color.inkSoft, bg: color.surfaceAlt, late: false };

/** « 08 min » */
export const pad2 = (n: number) => String(n).padStart(2, '0');

export function ElapsedBadge({ minutes, big = false }: { minutes: number; big?: boolean }) {
  const t = elapsedTone(minutes);
  return (
    <View
      accessibilityLabel={`Temps écoulé : ${minutes} minutes${t.late ? ', en retard' : ''}`}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
        backgroundColor: t.bg, borderRadius: radius.pill, paddingHorizontal: big ? space.lg : space.md, paddingVertical: big ? 8 : 5,
      }}
    >
      <Feather name={t.late ? 'alert-triangle' : 'clock'} size={big ? 20 : 15} color={t.fg} />
      <T style={{ fontFamily: font.semibold, fontSize: big ? 22 : 16, color: t.fg, fontVariant: ['tabular-nums'] }}>
        {pad2(minutes)} min
      </T>
    </View>
  );
}

/** Instruction du client, encadrée pour ne pas être manquée. */
export function KitchenNote({ note, big = false }: { note: string; big?: boolean }) {
  return (
    <View
      style={{
        marginTop: space.lg, padding: big ? space.lg : space.md, backgroundColor: color.surfaceAlt,
        borderRadius: radius.sm, borderWidth: 1, borderColor: color.lineStrong, borderLeftWidth: 4, borderLeftColor: color.accent,
      }}
    >
      <T variant="label" style={{ marginBottom: space.xs }}>{big ? 'Note du client' : 'Note'}</T>
      <T style={{ fontFamily: font.semibold, fontSize: big ? 24 : 17, lineHeight: big ? 32 : 24, color: color.ink }}>
        « {note} »
      </T>
    </View>
  );
}
