import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { pingDesktop } from '@/lib/desktop';
import { useSettings } from '@/store/settings';
import { colors, DISCLAIMER, fonts, spacing } from '@/theme/tokens';

export default function SettingsScreen() {
  const settings = useSettings();
  const [token, setToken] = useState(settings.flexToken);
  const [queryId, setQueryId] = useState(settings.flexQueryId);
  const [desktopUrl, setDesktopUrl] = useState(settings.desktopUrl);
  const [desktopStatus, setDesktopStatus] = useState<string | null>(null);

  const saveIbkr = async () => {
    await settings.setFlexCredentials(token, queryId);
    Alert.alert('Saved', 'IBKR credentials stored in the device secure store (Keychain/Keystore).');
  };

  const saveDesktop = async () => {
    await settings.setDesktopUrl(desktopUrl);
    setDesktopStatus('Testing…');
    const info = await pingDesktop(desktopUrl);
    setDesktopStatus(info.detail);
  };

  return (
    <KeyboardAvoidingView
      style={styles.safe}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.gap}>
          <Text style={styles.cardTitle}>IBKR FLEX WEB SERVICE</Text>
          <Text style={styles.bodyText}>
            One-time setup in IBKR Client Portal: Performance &amp; Reports → Flex Queries →
            create an Activity Flex Query with sections Open Positions, Cash Report and Net
            Asset Value (NAV), period &quot;Last Business Day&quot;, format XML, dates yyyyMMdd.
            Then enable Flex Web Service and generate a token. The token can only READ reports
            — it cannot trade.
          </Text>
          <Text style={styles.label}>Flex token</Text>
          <TextInput
            style={styles.input}
            value={token}
            onChangeText={setToken}
            placeholder="e.g. 987654321098765432109876"
            placeholderTextColor={colors.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
          />
          <Text style={styles.label}>Flex Query ID</Text>
          <TextInput
            style={styles.input}
            value={queryId}
            onChangeText={setQueryId}
            placeholder="e.g. 123456"
            placeholderTextColor={colors.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="number-pad"
          />
          <Button title="Save credentials" onPress={saveIbkr} />
          <Text style={styles.hint}>
            Stored in expo-secure-store (iOS Keychain / Android Keystore). Never leaves this
            device except to authenticate directly with IBKR over HTTPS.
          </Text>
        </Card>

        <Card style={styles.gap}>
          <Text style={styles.cardTitle}>CONNECT TO DESKTOP (OPTIONAL)</Text>
          <Text style={styles.bodyText}>
            If vibefolio desktop runs on your LAN, the app can use its endpoints
            (/regime, /ibkr/sync) for full-power analysis with the big local model.
          </Text>
          <Text style={styles.label}>Desktop URL</Text>
          <TextInput
            style={styles.input}
            value={desktopUrl}
            onChangeText={setDesktopUrl}
            placeholder="http://192.168.1.20:5001"
            placeholderTextColor={colors.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Button title="Save & test connection" variant="secondary" onPress={saveDesktop} />
          {desktopStatus ? <Text style={styles.hint}>{desktopStatus}</Text> : null}
        </Card>

        <Card style={styles.gap}>
          <Text style={styles.cardTitle}>ABOUT</Text>
          <View style={styles.aboutRow}>
            <Text style={styles.bodyText}>Version</Text>
            <Text style={styles.mono}>1.0.0</Text>
          </View>
          <Text style={styles.bodyText}>
            vibefolio mobile is the read-only companion of the vibefolio desktop pipeline.
            {'\n'}
            {DISCLAIMER} No data collection — everything stays on this device. Network calls
            are limited to Yahoo Finance, Interactive Brokers and Hugging Face (model
            download), plus your own desktop if configured.
          </Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  gap: { gap: spacing.md },
  cardTitle: {
    fontFamily: fonts.heading,
    fontSize: 12,
    letterSpacing: 1.4,
    color: colors.secondary,
  },
  bodyText: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.secondary },
  label: { fontFamily: fonts.sansSemi, fontSize: 12, color: colors.ink },
  hint: { fontFamily: fonts.sans, fontSize: 10, lineHeight: 14, color: colors.tertiary },
  mono: { fontFamily: fonts.mono, fontSize: 12, color: colors.ink },
  input: {
    backgroundColor: colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.ink,
  },
  aboutRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
