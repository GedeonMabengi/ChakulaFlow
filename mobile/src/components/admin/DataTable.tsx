// Tableau de données sobre : filets fins, colonnes alignées, chiffres tabulaires.
// Sous ~700 px de large, chaque ligne devient une carte empilée (1re colonne = titre).
import React, { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, TextStyle, useWindowDimensions, View, ViewStyle } from 'react-native';
import { Card, T } from '@/ui';
import { color, space } from '@/theme';

export type Column<R> = {
  key: string;
  label: string;
  /** Largeur fixe (px) ; sinon `flex`. */
  width?: number;
  flex?: number;
  align?: 'left' | 'right' | 'center';
  render: (row: R) => React.ReactNode;
  /** Masquée en mode cartes. */
  hideCompact?: boolean;
};

export const COMPACT_BELOW = 700;

const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

const cell = (v: React.ReactNode, align?: Column<unknown>['align']) =>
  typeof v === 'string' || typeof v === 'number'
    ? <T variant="body" numberOfLines={1} align={align === 'center' ? 'center' : align === 'right' ? 'right' : 'left'} style={tabular}>{v}</T>
    : v;

const colStyle = (c: Pick<Column<unknown>, 'width' | 'flex' | 'align'>): ViewStyle => ({
  ...(c.width ? { width: c.width } : { flex: c.flex ?? 1 }),
  minWidth: 0,
  paddingHorizontal: space.sm,
  alignItems: c.align === 'right' ? 'flex-end' : c.align === 'center' ? 'center' : 'flex-start',
});

export function DataTable<R>({ columns, rows, rowKey, onPressRow, rowLabel }: {
  columns: Column<R>[];
  rows: R[];
  rowKey: (row: R) => string | number;
  onPressRow?: (row: R) => void;
  /** Libellé d'accessibilité de la ligne cliquable. */
  rowLabel?: (row: R) => string;
}) {
  const { width: win } = useWindowDimensions();
  const [w, setW] = useState(win);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);
  const compact = w < COMPACT_BELOW;

  if (compact) {
    const [first, ...rest] = columns;
    return (
      <View onLayout={onLayout} style={{ gap: space.md }}>
        {rows.map((r) => (
          <Card key={rowKey(r)} onPress={onPressRow ? () => onPressRow(r) : undefined}>
            {first ? <View style={{ marginBottom: space.sm }}>{cell(first.render(r))}</View> : null}
            {rest.filter((c) => !c.hideCompact).map((c) => (
              <View key={c.key} style={st.kv}>
                <T variant="caption">{c.label}</T>
                <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{cell(c.render(r), 'right')}</View>
              </View>
            ))}
          </Card>
        ))}
      </View>
    );
  }

  return (
    <View onLayout={onLayout}>
      <Card padded={false}>
        <View style={[st.row, st.head]}>
          {columns.map((c) => (
            <View key={c.key} style={colStyle(c)}>
              <T variant="label" align={c.align === 'right' ? 'right' : c.align === 'center' ? 'center' : 'left'}>{c.label}</T>
            </View>
          ))}
        </View>
        {rows.map((r, i) => {
          const content = columns.map((c) => (
            <View key={c.key} style={colStyle(c)}>{cell(c.render(r), c.align)}</View>
          ));
          const base = [st.row, i < rows.length - 1 && st.sep];
          return onPressRow ? (
            <Pressable
              key={rowKey(r)}
              accessibilityRole="button"
              accessibilityLabel={rowLabel?.(r)}
              onPress={() => onPressRow(r)}
              style={({ pressed }) => [...base, pressed && { backgroundColor: color.surfaceAlt }]}
            >
              {content}
            </Pressable>
          ) : (
            <View key={rowKey(r)} style={base}>{content}</View>
          );
        })}
      </Card>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, paddingVertical: space.md, minHeight: 56 },
  head: { minHeight: 44, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.lineStrong },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  kv: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, paddingVertical: 6 },
});
