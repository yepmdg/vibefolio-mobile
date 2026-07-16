import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
} from '@expo-google-fonts/ibm-plex-sans';
import { SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';

import { Button } from '@/components/Button';
import { useHistory } from '@/store/history';
import { useLLM } from '@/store/llm';
import { usePortfolio } from '@/store/portfolio';
import { useSettings } from '@/store/settings';
import { useWatchlist } from '@/store/watchlist';
import { colors, fonts, spacing } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** First-launch gate — the user must accept before using the app. */
function DisclaimerGate() {
  const acceptDisclaimer = useSettings((s) => s.acceptDisclaimer);
  return (
    <SafeAreaView style={styles.gate}>
      <View style={styles.gateBody}>
        <Text style={styles.gateMark}>v~</Text>
        <Text style={styles.gateTitle}>vibefolio</Text>
        <Text style={styles.gateHeadline}>Educational tool.{'\n'}Not financial advice.</Text>
        <Text style={styles.gateText}>
          vibefolio is an educational research companion. It does not provide investment
          advice, recommendations, or brokerage services.
        </Text>
        <Text style={styles.gateText}>
          • AI-generated analysis can be wrong, incomplete, or out of date.{'\n'}
          • The app is read-only — it cannot place trades or move money.{'\n'}
          • All of your data stays on this device.{'\n'}
          • Always do your own research before making investment decisions.
        </Text>
      </View>
      <Button title="I understand — educational use only" onPress={() => acceptDisclaimer()} />
    </SafeAreaView>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });

  const hydrated = useSettings((s) => s.hydrated);
  const disclaimerAccepted = useSettings((s) => s.disclaimerAccepted);

  useEffect(() => {
    useSettings.getState().hydrate();
    usePortfolio.getState().hydrate();
    useWatchlist.getState().hydrate();
    useHistory.getState().hydrate();
    useLLM.getState().init();
  }, []);

  useEffect(() => {
    if (fontsLoaded && hydrated) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, hydrated]);

  if (!fontsLoaded || !hydrated) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {!disclaimerAccepted ? (
        <DisclaimerGate />
      ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="settings"
            options={{
              presentation: 'modal',
              headerShown: true,
              title: 'Settings',
              headerTitleStyle: { fontFamily: fonts.heading, color: colors.ink },
              headerStyle: { backgroundColor: colors.card },
            }}
          />
        </Stack>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  gate: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: spacing.xl,
    justifyContent: 'space-between',
  },
  gateBody: { gap: spacing.lg, marginTop: spacing.xxl },
  gateMark: {
    fontFamily: fonts.headingBold,
    fontSize: 44,
    color: colors.ink,
  },
  gateTitle: {
    fontFamily: fonts.heading,
    fontSize: 16,
    letterSpacing: 2,
    color: colors.tertiary,
    textTransform: 'uppercase',
  },
  gateHeadline: {
    fontFamily: fonts.headingBold,
    fontSize: 30,
    lineHeight: 36,
    color: colors.ink,
  },
  gateText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 20,
    color: colors.secondary,
  },
});
