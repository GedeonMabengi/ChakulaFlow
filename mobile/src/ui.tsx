// Primitives d'interface. Tous les écrans s'appuient dessus : ne pas recréer de boutons/cartes ad hoc.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { color, CONTENT_MAX, font, paymentTone, radius, shadow, space, statusTone } from './theme';
import { paymentStatusLabel, statusLabel } from './lib/format';
import type { OrderStatus, PaymentStatus } from './lib/types';

export type IconName = React.ComponentProps<typeof Feather>['name'];

export const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

// ── Typographie ───────────────────────────────────────────

type Variant = 'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'small' | 'caption' | 'label' | 'number';

const variants: Record<Variant, TextStyle> = {
  display: { fontFamily: font.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: color.ink },
  title: { fontFamily: font.display, fontSize: 26, lineHeight: 32, letterSpacing: -0.4, color: color.ink },
  heading: { fontFamily: font.semibold, fontSize: 17, lineHeight: 24, letterSpacing: -0.2, color: color.ink },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: color.ink },
  bodyStrong: { fontFamily: font.semibold, fontSize: 15, lineHeight: 22, color: color.ink },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: color.inkSoft },
  caption: { fontFamily: font.medium, fontSize: 12, lineHeight: 16, color: color.muted },
  label: { fontFamily: font.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase', color: color.muted },
  number: { fontFamily: font.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.5, color: color.ink, fontVariant: ['tabular-nums'] },
};

export function T({
  variant = 'body', color: c, align, style, numberOfLines, children,
}: {
  variant?: Variant; color?: string; align?: TextStyle['textAlign']; style?: StyleProp<TextStyle>;
  numberOfLines?: number; children: React.ReactNode;
}) {
  return (
    <Text numberOfLines={numberOfLines} style={[variants[variant], c ? { color: c } : null, align ? { textAlign: align } : null, style]}>
      {children}
    </Text>
  );
}

// ── Mise en page ──────────────────────────────────────────

/** Conteneur d'écran : fond crème, zone sûre, largeur max centrée (sauf `wide`). */
export function Screen({
  children, scroll = true, wide = false, padded = true, footer, refreshControl, contentStyle,
}: {
  children: React.ReactNode; scroll?: boolean; wide?: boolean; padded?: boolean;
  /** Barre fixe en bas (ex. bouton principal). */
  footer?: React.ReactNode; refreshControl?: React.ComponentProps<typeof ScrollView>['refreshControl'];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const inner: StyleProp<ViewStyle> = [
    { width: '100%', alignSelf: 'center', maxWidth: wide ? undefined : CONTENT_MAX },
    padded && { paddingHorizontal: space.xl },
    contentStyle,
  ];
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={s.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={[{ paddingBottom: space.xxxl }, ...inner]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, ...inner]}>{children}</View>
        )}
        {footer ? <Footer>{footer}</Footer> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Footer({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
      <View style={{ width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' }}>{children}</View>
    </View>
  );
}

/** En-tête d'écran : retour optionnel, sur-titre, titre serif, actions à droite. */
export function Header({
  title, eyebrow, subtitle, back = false, onBack, right,
}: {
  title: string; eyebrow?: string; subtitle?: string; back?: boolean; onBack?: () => void; right?: React.ReactNode;
}) {
  return (
    <View style={{ paddingTop: space.lg, paddingBottom: space.xl }}>
      {(back || right) && (
        <View style={[s.row, { justifyContent: 'space-between', marginBottom: space.lg, minHeight: 40 }]}>
          {back ? (
            <IconButton
              icon="arrow-left"
              label="Retour"
              onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
            />
          ) : <View />}
          <View style={[s.row, { gap: space.sm }]}>{right}</View>
        </View>
      )}
      {eyebrow ? <T variant="label" style={{ marginBottom: space.xs }}>{eyebrow}</T> : null}
      <T variant="display">{title}</T>
      {subtitle ? <T variant="small" style={{ marginTop: space.xs }}>{subtitle}</T> : null}
    </View>
  );
}

export function Row({ children, gap = space.md, style, wrap }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[s.row, { gap }, wrap && { flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Section({ title, action, children, style }: { title?: string; action?: React.ReactNode; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginBottom: space.xl }, style]}>
      {(title || action) && (
        <View style={[s.row, { justifyContent: 'space-between', marginBottom: space.md }]}>
          {title ? <T variant="label">{title}</T> : <View />}
          {action}
        </View>
      )}
      {children}
    </View>
  );
}

export const Divider = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[s.divider, style]} />;

export const Spacer = ({ size = space.lg }: { size?: number }) => <View style={{ height: size }} />;

// ── Actions ───────────────────────────────────────────────

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger';

export function Button({
  title, onPress, variant = 'primary', size = 'md', icon, loading, disabled, full = true, style,
}: {
  title: string; onPress?: () => void; variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg';
  icon?: IconName; loading?: boolean; disabled?: boolean; full?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const v = buttonVariants[variant];
  const h = size === 'lg' ? 58 : size === 'sm' ? 38 : 50;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => [
        s.button,
        { height: h, backgroundColor: v.bg, borderColor: v.border, paddingHorizontal: size === 'sm' ? space.lg : space.xl },
        full ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' },
        pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
        off && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon ? <Feather name={icon} size={size === 'sm' ? 15 : 18} color={v.fg} /> : null}
          <Text style={[s.buttonText, { color: v.fg, fontSize: size === 'lg' ? 16 : size === 'sm' ? 13 : 15 }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const buttonVariants: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: color.ink, fg: color.onInk, border: color.ink },
  accent: { bg: color.accent, fg: '#FFFFFF', border: color.accent },
  secondary: { bg: color.surface, fg: color.ink, border: color.lineStrong },
  ghost: { bg: 'transparent', fg: color.ink, border: 'transparent' },
  danger: { bg: color.surface, fg: color.danger, border: color.dangerSoft },
};

export function IconButton({
  icon, onPress, label, badge, tone = 'default', size = 40,
}: { icon: IconName; onPress?: () => void; label: string; badge?: number; tone?: 'default' | 'ink'; size?: number }) {
  const ink = tone === 'ink';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => [
        s.iconButton,
        { width: size, height: size, backgroundColor: ink ? color.ink : color.surface, borderColor: ink ? color.ink : color.line },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Feather name={icon} size={18} color={ink ? color.onInk : color.ink} />
      {badge ? (
        <View style={s.badgeDot}>
          <Text style={s.badgeDotText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Lien texte discret. */
export function TextLink({ title, onPress, color: c = color.ink, icon }: { title: string; onPress: () => void; color?: string; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={({ pressed }) => [s.row, { gap: 6 }, pressed && { opacity: 0.6 }]}>
      <Text style={{ fontFamily: font.semibold, fontSize: 14, color: c, textDecorationLine: 'underline', textDecorationColor: color.lineStrong }}>{title}</Text>
      {icon ? <Feather name={icon} size={14} color={c} /> : null}
    </Pressable>
  );
}

// ── Surfaces ──────────────────────────────────────────────

export function Card({
  children, onPress, style, padded = true, tone = 'surface',
}: {
  children: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; padded?: boolean;
  tone?: 'surface' | 'alt' | 'ink';
}) {
  const bg = tone === 'ink' ? color.ink : tone === 'alt' ? color.surfaceAlt : color.surface;
  const base: StyleProp<ViewStyle> = [
    s.card, { backgroundColor: bg, borderColor: tone === 'surface' ? color.line : bg }, padded && { padding: space.lg }, style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [base, pressed && { opacity: 0.92, transform: [{ scale: 0.995 }] }]}
    >
      {children}
    </Pressable>
  );
}

/** Pastille de statut — couleur douce, texte lisible. */
export function Pill({ label, fg = color.inkSoft, bg = color.surfaceAlt, icon, size = 'md' }: {
  label: string; fg?: string; bg?: string; icon?: IconName; size?: 'sm' | 'md';
}) {
  return (
    <View style={[s.pill, { backgroundColor: bg, paddingVertical: size === 'sm' ? 3 : 5, paddingHorizontal: size === 'sm' ? 8 : 10 }]}>
      {icon ? <Feather name={icon} size={12} color={fg} /> : <View style={[s.pillDot, { backgroundColor: fg }]} />}
      <Text style={{ fontFamily: font.semibold, fontSize: size === 'sm' ? 11 : 12, color: fg }}>{label}</Text>
    </View>
  );
}

export const StatusPill = ({ status, label, size }: { status: OrderStatus; label?: string; size?: 'sm' | 'md' }) => (
  <Pill label={label ?? statusLabel[status]} fg={statusTone[status].fg} bg={statusTone[status].bg} size={size} />
);

export const PaymentPill = ({ status, size }: { status: PaymentStatus; size?: 'sm' | 'md' }) => (
  <Pill label={paymentStatusLabel[status]} fg={paymentTone[status].fg} bg={paymentTone[status].bg} size={size} />
);

/** Indicateur chiffré (dashboards). */
export function Stat({ label, value, hint, tone, icon, style }: {
  label: string; value: string | number; hint?: string; tone?: string; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Card style={[{ flex: 1, minWidth: 150 }, style]}>
      <Row gap={6} style={{ marginBottom: space.md }}>
        {icon ? <Feather name={icon} size={14} color={tone ?? color.muted} /> : null}
        <T variant="label" color={tone}>{label}</T>
      </Row>
      <T variant="number">{value}</T>
      {hint ? <T variant="caption" style={{ marginTop: space.xs }}>{hint}</T> : null}
    </Card>
  );
}

/** Ligne libellé / valeur (totaux, détails). */
export function KeyValue({ label, value, strong, muted, style }: {
  label: string; value: React.ReactNode; strong?: boolean; muted?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.row, { justifyContent: 'space-between', paddingVertical: 6 }, style]}>
      <T variant={strong ? 'bodyStrong' : 'body'} color={muted ? color.muted : strong ? color.ink : color.inkSoft}>{label}</T>
      {typeof value === 'string' || typeof value === 'number'
        ? <T variant={strong ? 'heading' : 'body'} style={{ fontVariant: ['tabular-nums'] }}>{value}</T>
        : value}
    </View>
  );
}

// ── Saisie ────────────────────────────────────────────────

export function Field({
  label, error, hint, icon, style, ...input
}: TextInputProps & { label?: string; error?: string | null; hint?: string; icon?: IconName }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ marginBottom: space.lg }, style as StyleProp<ViewStyle>]}>
      {label ? <T variant="caption" color={color.inkSoft} style={{ marginBottom: 6 }}>{label}</T> : null}
      <View style={[s.field, focused && { borderColor: color.ink }, !!error && { borderColor: color.danger }]}>
        {icon ? <Feather name={icon} size={16} color={color.muted} /> : null}
        <TextInput
          placeholderTextColor={color.muted}
          selectionColor={color.accent}
          {...input}
          onFocus={(e) => { setFocused(true); input.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
          style={[s.fieldInput, input.multiline && { minHeight: 88, textAlignVertical: 'top', paddingTop: 14 }]}
        />
      </View>
      {error ? <T variant="caption" color={color.danger} style={{ marginTop: 6 }}>{error}</T>
        : hint ? <T variant="caption" style={{ marginTop: 6 }}>{hint}</T> : null}
    </View>
  );
}

/** Sélecteur de quantité « − 2 + ». */
export function Stepper({ value, onChange, min = 0, max = 99, size = 'md' }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; size?: 'sm' | 'md';
}) {
  const d = size === 'sm' ? 30 : 38;
  const btn = (icon: IconName, next: number, label: string, off: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={off}
      hitSlop={6}
      onPress={() => { tap(); onChange(next); }}
      style={({ pressed }) => [s.stepBtn, { width: d, height: d }, off && { opacity: 0.3 }, pressed && { backgroundColor: color.sunk }]}
    >
      <Feather name={icon} size={size === 'sm' ? 14 : 16} color={color.ink} />
    </Pressable>
  );
  return (
    <View style={[s.row, { gap: space.md }]}>
      {btn('minus', value - 1, 'Diminuer', value <= min)}
      <Text style={[s.stepValue, size === 'sm' && { fontSize: 15, minWidth: 18 }]}>{value}</Text>
      {btn('plus', value + 1, 'Augmenter', value >= max)}
    </View>
  );
}

/** Filtres horizontaux (statuts, catégories). */
export function Chips<K extends string | number>({ options, value, onChange, style }: {
  options: { key: K; label: string; count?: number }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle>;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={style} contentContainerStyle={{ gap: space.sm, paddingVertical: 2 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={String(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => { tap(); onChange(o.key); }}
            style={[s.chip, on && { backgroundColor: color.ink, borderColor: color.ink }]}
          >
            <Text style={[s.chipText, on && { color: color.onInk }]}>{o.label}</Text>
            {o.count !== undefined ? (
              <Text style={[s.chipCount, on && { color: color.onInk, opacity: 0.7 }]}>{o.count}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Choix exclusif vertical (moyen de paiement…). */
export function RadioList<K extends string>({ options, value, onChange }: {
  options: { key: K; label: string; hint?: string; icon?: IconName; disabled?: boolean }[]; value: K | null; onChange: (k: K) => void;
}) {
  return (
    <View style={{ gap: space.sm }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: o.disabled }}
            disabled={o.disabled}
            onPress={() => { tap(); onChange(o.key); }}
            style={[s.radio, on && { borderColor: color.ink, backgroundColor: color.surface }, o.disabled && { opacity: 0.4 }]}
          >
            {o.icon ? <View style={s.radioIcon}><Feather name={o.icon} size={18} color={color.ink} /></View> : null}
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{o.label}</T>
              {o.hint ? <T variant="caption">{o.hint}</T> : null}
            </View>
            <View style={[s.radioDot, on && { borderColor: color.ink }]}>{on ? <View style={s.radioDotInner} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange, label, hint }: { value: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => { tap(); onChange(!value); }}
      style={[s.row, { justifyContent: 'space-between', paddingVertical: space.md, gap: space.lg }]}
    >
      <View style={{ flex: 1 }}>
        <T variant="body">{label}</T>
        {hint ? <T variant="caption">{hint}</T> : null}
      </View>
      <View style={[s.toggle, value && { backgroundColor: color.ink }]}>
        <View style={[s.toggleKnob, value && { transform: [{ translateX: 18 }] }]} />
      </View>
    </Pressable>
  );
}

// ── États ─────────────────────────────────────────────────

export function Loading({ label }: { label?: string }) {
  return (
    <View style={s.center}>
      <ActivityIndicator color={color.ink} />
      {label ? <T variant="small" style={{ marginTop: space.md }}>{label}</T> : null}
    </View>
  );
}

export function Empty({ icon = 'inbox', title, message, action }: { icon?: IconName; title: string; message?: string; action?: React.ReactNode }) {
  return (
    <View style={[s.center, { paddingVertical: space.xxxl }]}>
      <View style={s.emptyIcon}><Feather name={icon} size={22} color={color.muted} /></View>
      <T variant="heading" align="center">{title}</T>
      {message ? <T variant="small" align="center" style={{ marginTop: space.xs, maxWidth: 320 }}>{message}</T> : null}
      {action ? <View style={{ marginTop: space.xl }}>{action}</View> : null}
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Empty
      icon="alert-circle"
      title="Oups"
      message={message}
      action={onRetry ? <Button title="Réessayer" variant="secondary" full={false} onPress={onRetry} /> : undefined}
    />
  );
}

/** Bandeau d'information ou d'alerte inline. */
export function Notice({ tone = 'info', icon, title, message, action }: {
  tone?: 'info' | 'success' | 'warning' | 'danger'; icon?: IconName; title: string; message?: string; action?: React.ReactNode;
}) {
  const t = {
    info: [color.info, color.infoSoft, 'info'],
    success: [color.success, color.successSoft, 'check-circle'],
    warning: [color.warning, color.warningSoft, 'alert-triangle'],
    danger: [color.danger, color.dangerSoft, 'x-circle'],
  }[tone] as [string, string, IconName];
  return (
    <View style={[s.notice, { backgroundColor: t[1] }]}>
      <Feather name={icon ?? t[2]} size={18} color={t[0]} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" color={t[0]}>{title}</T>
        {message ? <T variant="small" color={color.inkSoft} style={{ marginTop: 2 }}>{message}</T> : null}
        {action ? <View style={{ marginTop: space.md }}>{action}</View> : null}
      </View>
    </View>
  );
}

// ── Superpositions ────────────────────────────────────────

/** Feuille modale (bas d'écran sur mobile, centrée sur grand écran). */
export function Sheet({ visible, onClose, title, children, footer }: {
  visible: boolean; onClose: () => void; title?: string; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetWrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer" />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, space.xl) }]}>
          <View style={s.sheetHandle} />
          <View style={[s.row, { justifyContent: 'space-between', marginBottom: space.lg }]}>
            <T variant="title" style={{ flex: 1 }}>{title ?? ''}</T>
            <IconButton icon="x" label="Fermer" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }}>
            {children}
          </ScrollView>
          {footer ? <View style={{ marginTop: space.lg }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Confirmation native (Alert) ou web (window.confirm). */
export function confirmAsync(title: string, message?: string, confirmLabel = 'Confirmer', destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

/** Message d'erreur simple. */
export function alertError(e: unknown) {
  const msg = e instanceof Error ? e.message : 'Une erreur est survenue.';
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert('Erreur', msg);
}

// ── Toast ─────────────────────────────────────────────────

type ToastMsg = { text: string; tone: 'success' | 'info' | 'danger' };
const ToastCtx = createContext<(text: string, tone?: ToastMsg['tone']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const show = useCallback((text: string, tone: ToastMsg['tone'] = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    setMsg({ text, tone });
    Animated.spring(anim, { toValue: 1, useNativeDriver: Platform.OS !== 'web', friction: 8 }).start();
    timer.current = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start(() => setMsg(null));
    }, 2600);
  }, [anim]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const icon: IconName = msg?.tone === 'danger' ? 'alert-circle' : msg?.tone === 'info' ? 'bell' : 'check';
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg ? (
        <Animated.View
          pointerEvents="none"
          style={[s.toast, {
            top: insets.top + space.md,
            opacity: anim,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
          }]}
        >
          <Feather name={icon} size={16} color={msg.tone === 'danger' ? '#F2B8B0' : color.onInk} />
          <Text style={s.toastText}>{msg.text}</Text>
        </Animated.View>
      ) : null}
    </ToastCtx.Provider>
  );
}

// ── Styles ────────────────────────────────────────────────

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: color.lineStrong, marginVertical: space.lg },
  footer: {
    paddingHorizontal: space.xl, paddingTop: space.md, backgroundColor: color.bg,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line,
  },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
    borderRadius: radius.pill, borderWidth: 1,
  },
  buttonText: { fontFamily: font.semibold, letterSpacing: 0.1 },
  iconButton: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  badgeDot: {
    position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color.bg,
  },
  badgeDotText: { color: '#fff', fontFamily: font.semibold, fontSize: 9 },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, alignSelf: 'flex-start' },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg,
    backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.line,
  },
  fieldInput: {
    flex: 1, minHeight: 50, fontFamily: font.regular, fontSize: 15, color: color.ink,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  stepBtn: {
    borderRadius: radius.pill, borderWidth: 1, borderColor: color.lineStrong,
    alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface,
  },
  stepValue: { fontFamily: font.semibold, fontSize: 17, color: color.ink, minWidth: 22, textAlign: 'center', fontVariant: ['tabular-nums'] },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: space.lg,
    borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface,
  },
  chipText: { fontFamily: font.medium, fontSize: 13, color: color.ink },
  chipCount: { fontFamily: font.semibold, fontSize: 12, color: color.muted },
  radio: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg,
    borderRadius: radius.md, borderWidth: 1, borderColor: color.line, backgroundColor: color.surfaceAlt,
  },
  radioIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: color.lineStrong, alignItems: 'center', justifyContent: 'center' },
  radioDotInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.ink },
  toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: color.lineStrong, padding: 3 },
  toggleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', ...shadow.soft },
  emptyIcon: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: color.surfaceAlt,
    alignItems: 'center', justifyContent: 'center', marginBottom: space.lg,
  },
  notice: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.md },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: color.overlay },
  sheet: {
    width: '100%', maxWidth: 560, maxHeight: '92%', backgroundColor: color.bg,
    borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: space.xl, paddingTop: space.md,
    ...shadow.lifted,
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: color.lineStrong, marginBottom: space.lg },
  toast: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.sm,
    backgroundColor: color.ink, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.pill,
    maxWidth: 480, ...shadow.lifted,
  },
  toastText: { fontFamily: font.medium, fontSize: 14, color: color.onInk },
});
