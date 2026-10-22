// Graphiques minimalistes en View : une seule couleur (encre), l'accent pour la valeur mise en avant,
// libellés directs, chiffres tabulaires.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { T } from '@/ui';
import { color, space } from '@/theme';

export type Bar = { label: string; value: number; display?: string };

const summary = (data: Bar[]) => data.map((d) => `${d.label} : ${d.display ?? d.value}`).join(', ');

/** Barres horizontales (classements). `highlight` = index mis en avant. */
export function HBars({ data, highlight, labelWidth = 140 }: { data: Bar[]; highlight?: number; labelWidth?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ gap: space.md }} accessible accessibilityLabel={summary(data)}>
      {data.map((d, i) => {
        const ratio = Math.max(0, Math.min(1, d.value / max));
        return (
          <View key={`${d.label}-${i}`} style={st.hRow}>
            <T variant="small" color={color.ink} numberOfLines={1} style={{ width: labelWidth }}>{d.label}</T>
            <View style={st.hTrack}>
              <View style={[st.hBar, { flex: ratio, backgroundColor: i === highlight ? color.accent : color.ink }]} />
              <View style={{ flex: 1 - ratio }} />
            </View>
            <T variant="caption" color={i === highlight ? color.accent : color.inkSoft} style={st.hValue}>
              {d.display ?? String(d.value)}
            </T>
          </View>
        );
      })}
    </View>
  );
}

/** Barres verticales (évolution). Valeurs affichées au-dessus si peu de barres, sinon seulement la mise en avant. */
export function VBars({ data, height = 180, highlight }: { data: Bar[]; height?: number; highlight?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const dense = data.length > 8;
  const gap = data.length > 20 ? 2 : data.length > 12 ? 4 : space.sm;
  const every = Math.max(1, Math.ceil(data.length / 10));
  const plot = height - 22;
  return (
    <View accessible accessibilityLabel={summary(data)}>
      <View style={[st.vPlot, { height, gap }]}>
        {data.map((d, i) => {
          const on = i === highlight;
          return (
            <View key={`${d.label}-${i}`} style={st.vCol}>
              {!dense || on ? (
                <T variant="caption" color={on ? color.accent : color.inkSoft} numberOfLines={1} style={st.vValue}>
                  {d.display ?? String(d.value)}
                </T>
              ) : null}
              <View style={[st.vBar, {
                height: Math.max(2, (d.value / max) * plot),
                backgroundColor: on ? color.accent : color.ink,
              }]} />
            </View>
          );
        })}
      </View>
      <View style={[st.vLabels, { gap }]}>
        {data.map((d, i) => (
          <View key={`${d.label}-${i}`} style={{ flex: 1, alignItems: 'center' }}>
            {i % every === 0 ? <T variant="caption" numberOfLines={1}>{d.label}</T> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Index de la plus grande valeur (-1 si vide). */
export const maxIndex = (data: { value: number }[]) =>
  data.reduce((best, d, i) => (best < 0 || d.value > data[best].value ? i : best), -1);

const st = StyleSheet.create({
  hRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hTrack: { flex: 1, flexDirection: 'row', height: 8, borderRadius: 4, backgroundColor: color.surfaceAlt, overflow: 'hidden' },
  hBar: { minWidth: 2, borderRadius: 4 },
  hValue: { minWidth: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
  vPlot: {
    flexDirection: 'row', alignItems: 'flex-end',
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.lineStrong,
  },
  vCol: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  vValue: { marginBottom: 4, fontVariant: ['tabular-nums'], fontSize: 11 },
  vBar: { width: '100%', maxWidth: 40, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  vLabels: { flexDirection: 'row', marginTop: space.sm },
});
