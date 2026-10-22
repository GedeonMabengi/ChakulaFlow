import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const types = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
} as const;

/** Retour haptique de résultat (scan, service, alerte). Ignoré sur le web. */
export function notify(kind: keyof typeof types) {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(types[kind]).catch(() => {});
}
