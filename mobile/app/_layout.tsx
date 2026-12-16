import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
// Import par graisse : l'index du paquet embarquerait les 18 fichiers de chaque famille (~7 Mo).
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { useHydrated, usePublicSettings } from '@/lib/data';
import { CartProvider } from '@/lib/session';
import { ErrorView, Loading, Screen, ToastProvider } from '@/ui';
import { color } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fonts] = useFonts({
    Fraunces_600SemiBold, Fraunces_400Regular_Italic, Inter_400Regular, Inter_500Medium, Inter_600SemiBold,
  });
  const hydrated = useHydrated();
  const settings = usePublicSettings();
  const ready = fonts && hydrated;

  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ToastProvider>
        {!settings.data ? (
          <Screen>
            {settings.error ? <ErrorView message={settings.error} onRetry={settings.refresh} /> : <Loading label="Chargement du restaurant…" />}
          </Screen>
        ) : (
        <CartProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg }, animation: 'slide_from_right' }} />
        </CartProvider>
        )}
      </ToastProvider>
    </SafeAreaProvider>
  );
}
