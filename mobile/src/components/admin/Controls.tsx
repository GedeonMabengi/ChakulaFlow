// Petits contrôles admin : interrupteur compact (cellules de tableau), choix d'image, garde d'erreur.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api, ApiError } from '@/lib/data';
import { alertError, tap } from '@/ui';
import { color, font, shadow, space } from '@/theme';

/** Interrupteur compact, utilisable dans une cellule de tableau. `label` sert à l'accessibilité et s'affiche si `showLabel`. */
export function InlineSwitch({ value, onChange, label, showLabel = false, disabled = false }: {
  value: boolean; onChange: (v: boolean) => void; label: string; showLabel?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => { tap(); onChange(!value); }}
      style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }, disabled && { opacity: 0.4 }]}
    >
      <View style={[st.track, value && { backgroundColor: color.ink }]}>
        <View style={[st.knob, value && { transform: [{ translateX: 16 }] }]} />
      </View>
      {showLabel ? <Text style={[st.text, !value && { color: color.muted }]}>{label}</Text> : null}
    </Pressable>
  );
}

/** Exécute une action et affiche l'erreur (message FR) au lieu de la propager. */
export async function attempt<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch (e) {
    alertError(e);
    return undefined;
  }
}

/** Galerie -> recadrage 4:3 -> stockage local. Renvoie l'URL utilisable par <Image>, ou null si annulé. */
export async function pickImage(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new ApiError(403, "Autorisez l'accès aux photos pour choisir une image.");
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.6,
    base64: true,
  });
  const asset = res.canceled ? null : res.assets[0];
  if (!asset) return null;
  if (!asset.base64) throw new ApiError(400, "Impossible de lire l'image choisie.");
  const mime = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
  const { url } = await api.upload({ data: asset.base64, mime });
  return url;
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  track: { width: 38, height: 22, borderRadius: 11, backgroundColor: color.lineStrong, padding: 3 },
  knob: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', ...shadow.soft },
  text: { fontFamily: font.medium, fontSize: 13, color: color.ink },
});
