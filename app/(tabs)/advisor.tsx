import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';
import { TerminalCard, TerminalText } from '@/components/TerminalCard';
import { desktopSync, pingDesktop } from '@/lib/desktop';
import { fetchNews, fetchQuotes } from '@/lib/yahoo';
import { DEFAULT_MODEL } from '@/lib/llm';
import { buildQuickVerdictPrompt, buildRebalancePrompt, ADVISOR_SYSTEM_PROMPT } from '@/lib/prompts';
import { useHistory } from '@/store/history';
import { useLLM } from '@/store/llm';
import { usePortfolio } from '@/store/portfolio';
import { useRegime } from '@/store/regime';
import { useSettings } from '@/store/settings';
import { useWatchlist } from '@/store/watchlist';
import { colors, fonts, spacing } from '@/theme/tokens';

type Engine = 'on-device' | 'desktop';

export default function AdvisorScreen() {
  const llm = useLLM();
  const { portfolio } = usePortfolio();
  const { regime, refresh: refreshRegime } = useRegime();
  const { tickers } = useWatchlist();
  const addToHistory = useHistory((s) => s.add);
  const { desktopUrl, useDesktop, setUseDesktop } = useSettings();

  const [output, setOutput] = useState('');
  const [outputTitle, setOutputTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [desktopStatus, setDesktopStatus] = useState<string | null>(null);

  useEffect(() => {
    refreshRegime();
  }, [refreshRegime]);

  const engine: Engine = useDesktop && desktopUrl ? 'desktop' : 'on-device';
  const onDeviceReady = llm.status === 'ready' || llm.status === 'generating';
  const canRun = engine === 'desktop' || onDeviceReady;

  const runOnDevice = async (title: string, prompt: string, kind: 'portfolio' | 'ticker', ticker?: string) => {
    setBusy(true);
    setRunError(null);
    setOutputTitle(title);
    setOutput('');
    try {
      let streamed = '';
      const text = await llm.run(prompt, {
        system: ADVISOR_SYSTEM_PROMPT,
        maxTokens: kind === 'ticker' ? 220 : 420,
        onToken: (tok) => {
          streamed += tok;
          setOutput(streamed);
        },
      });
      setOutput(text || streamed);
      await addToHistory({
        kind,
        ticker,
        title,
        output: text || streamed,
        engine: 'on-device',
        regime: regime?.regime,
        model: DEFAULT_MODEL.name,
      });
    } catch (e) {
      setRunError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const evaluatePortfolio = async () => {
    if (!portfolio || portfolio.positions.length === 0) {
      setRunError('Sync your IBKR portfolio first (Portfolio tab).');
      return;
    }
    setRunError(null);

    if (engine === 'desktop') {
      // Full-power path: the desktop runs Flex sync + its big local model
      setBusy(true);
      setOutputTitle('Portfolio evaluation (desktop)');
      setOutput('Desktop is syncing IBKR and running the full rebalance analysis…');
      try {
        const result = await desktopSync(desktopUrl);
        const advice = result.rebalancing ?? 'Desktop returned no rebalance text.';
        setOutput(advice);
        await addToHistory({
          kind: 'portfolio',
          title: 'Portfolio evaluation (desktop)',
          output: advice,
          engine: 'desktop',
          regime: regime?.regime,
        });
      } catch (e) {
        setOutput('');
        setRunError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
      return;
    }

    // On-device path: positions + live quotes + deterministic regime
    setBusy(true);
    setOutputTitle('Portfolio evaluation');
    setOutput('Fetching live quotes…');
    try {
      const quotes = await fetchQuotes(portfolio.positions.map((p) => p.ticker));
      const prompt = buildRebalancePrompt({
        positions: portfolio.positions,
        total: portfolio.totalValue,
        currency: portfolio.currency,
        quotes,
        regime,
      });
      setBusy(false);
      await runOnDevice('Portfolio evaluation', prompt, 'portfolio');
    } catch (e) {
      setBusy(false);
      setOutput('');
      setRunError(e instanceof Error ? e.message : String(e));
    }
  };

  const quickVerdict = async (ticker: string) => {
    setRunError(null);
    setBusy(true);
    setOutputTitle(`${ticker} — bull vs bear`);
    setOutput('Fetching live data…');
    try {
      const [quotes, news] = await Promise.all([fetchQuotes([ticker]), fetchNews(ticker)]);
      const quote = quotes[ticker];
      if (!quote) throw new Error(`No quote data for ${ticker}.`);
      const prompt = buildQuickVerdictPrompt({ quote, news, regime });
      setBusy(false);
      await runOnDevice(`${ticker} — bull vs bear`, prompt, 'ticker', ticker);
    } catch (e) {
      setBusy(false);
      setOutput('');
      setRunError(e instanceof Error ? e.message : String(e));
    }
  };

  const testDesktop = async () => {
    setDesktopStatus('Testing…');
    const info = await pingDesktop(desktopUrl);
    setDesktopStatus(info.detail);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.h1}>Advisor</Text>

        <DisclaimerBanner />

        {/* Engine card */}
        <Card style={styles.gap}>
          <Text style={styles.cardTitle}>AI ENGINE</Text>

          {llm.status === 'unsupported' ? (
            <Text style={styles.bodyText}>
              On-device AI requires a development build — llama.rn is a native module and is
              not available in Expo Go. Build with `npx expo prebuild` + `expo run:ios/android`,
              or use Connect to desktop below.
            </Text>
          ) : llm.status === 'not-downloaded' || llm.status === 'error' ? (
            <>
              <Text style={styles.bodyText}>
                Analysis runs entirely on this phone with {DEFAULT_MODEL.name}. One-time
                download (~1.1 GB) from Hugging Face — use Wi-Fi. The model is never bundled
                with the app.
              </Text>
              {llm.error ? <Text style={styles.error}>{llm.error}</Text> : null}
              <Button title="Download model" onPress={llm.download} />
            </>
          ) : llm.status === 'downloading' ? (
            <>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${llm.progressPct}%` }]} />
              </View>
              <Text style={styles.mono}>{llm.progressPct.toFixed(0)}% of ~1.1 GB</Text>
            </>
          ) : (
            <View style={styles.readyRow}>
              <Text style={styles.mono}>● {DEFAULT_MODEL.name} — ready</Text>
              <Pressable accessibilityRole="button" onPress={llm.removeModel} hitSlop={8}>
                <Text style={styles.removeText}>delete</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.divider} />

          <View style={styles.desktopRow}>
            <View style={styles.desktopLeft}>
              <Text style={styles.subTitle}>Connect to desktop</Text>
              <Text style={styles.hint}>
                {desktopUrl
                  ? `Full-power analysis via vibefolio desktop at ${desktopUrl}`
                  : 'Set the desktop URL in Settings to enable.'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: useDesktop }}
              onPress={() => (desktopUrl ? setUseDesktop(!useDesktop) : router.push('/settings'))}
              style={[styles.toggle, useDesktop && desktopUrl ? styles.toggleOn : null]}
            >
              <View style={[styles.knob, useDesktop && desktopUrl ? styles.knobOn : null]} />
            </Pressable>
          </View>
          {desktopUrl ? (
            <Pressable accessibilityRole="button" onPress={testDesktop}>
              <Text style={styles.link}>Test connection</Text>
            </Pressable>
          ) : null}
          {desktopStatus ? <Text style={styles.hint}>{desktopStatus}</Text> : null}
        </Card>

        {/* Actions */}
        <Card style={styles.gap}>
          <Text style={styles.cardTitle}>EVALUATE MY PORTFOLIO</Text>
          <Text style={styles.bodyText}>
            IBKR positions + live quotes + the deterministic market regime, run through a
            rebalance analysis{engine === 'desktop' ? ' on your desktop model' : ' on-device'}.
          </Text>
          <Button
            title="Evaluate my portfolio"
            onPress={evaluatePortfolio}
            disabled={!canRun || busy || llm.status === 'generating'}
            loading={busy && outputTitle.startsWith('Portfolio')}
          />
        </Card>

        <Card style={styles.gap}>
          <Text style={styles.cardTitle}>QUICK VERDICT — WATCHLIST</Text>
          <Text style={styles.bodyText}>
            One combined bull / bear / judge pass per stock (adapted from the desktop debate
            pipeline), grounded in the live quote and this week&apos;s headlines.
          </Text>
          <View style={styles.chips}>
            {tickers.map((t) => (
              <Pressable
                key={t}
                accessibilityRole="button"
                style={styles.chip}
                disabled={(!onDeviceReady && engine === 'on-device') || busy || llm.status === 'generating'}
                onPress={() =>
                  engine === 'desktop'
                    ? setRunError('Per-stock verdicts run on-device — disable desktop mode, or use the desktop app directly.')
                    : quickVerdict(t)
                }
              >
                <Text style={styles.chipText}>{t}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        {runError ? <Text style={styles.error}>{runError}</Text> : null}

        {(output || busy || llm.status === 'generating') && (
          <TerminalCard label={outputTitle ? outputTitle.toUpperCase() : 'VIBEFOLIO AI'}>
            {output ? (
              <TerminalText>{output}</TerminalText>
            ) : (
              <ActivityIndicator color={colors.terminalDim} />
            )}
          </TerminalCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  h1: { fontFamily: fonts.headingBold, fontSize: 26, color: colors.ink },
  gap: { gap: spacing.md },
  cardTitle: {
    fontFamily: fonts.heading,
    fontSize: 12,
    letterSpacing: 1.4,
    color: colors.secondary,
  },
  subTitle: { fontFamily: fonts.sansSemi, fontSize: 13, color: colors.ink },
  bodyText: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.secondary },
  hint: { fontFamily: fonts.sans, fontSize: 11, color: colors.tertiary },
  mono: { fontFamily: fonts.mono, fontSize: 12, color: colors.ink },
  error: { fontFamily: fonts.sans, fontSize: 12, color: colors.negative },
  link: { fontFamily: fonts.sansSemi, fontSize: 12, color: colors.accent },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: { height: 6, backgroundColor: colors.accent },
  readyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  removeText: { fontFamily: fonts.sans, fontSize: 11, color: colors.negative },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  desktopRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  desktopLeft: { flex: 1, gap: 2 },
  toggle: {
    width: 46,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.border,
    padding: 3,
    justifyContent: 'center',
  },
  toggleOn: { backgroundColor: colors.accent },
  knob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
  },
  knobOn: { alignSelf: 'flex-end' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  chipText: { fontFamily: fonts.monoMedium, fontSize: 12, color: colors.ink },
});
