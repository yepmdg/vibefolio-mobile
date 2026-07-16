import React, { useCallback, useEffect } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';
import { PositionRow } from '@/components/PositionRow';
import { RegimeCard } from '@/components/RegimeCard';
import { fmtFlexDate, fmtMoney, fmtSigned, timeAgo } from '@/lib/format';
import { usePortfolio } from '@/store/portfolio';
import { useRegime } from '@/store/regime';
import { useSettings } from '@/store/settings';
import { colors, fonts, spacing } from '@/theme/tokens';

export default function PortfolioScreen() {
  const { portfolio, syncing, progress, error, credentialsInvalid, lastSyncAt, sync } =
    usePortfolio();
  const { regime, loading: regimeLoading, source, refresh: refreshRegime } = useRegime();
  const hasCredentials = useSettings((s) => Boolean(s.flexToken && s.flexQueryId));
  const useDesktop = useSettings((s) => s.useDesktop && Boolean(s.desktopUrl));

  useEffect(() => {
    refreshRegime();
  }, [refreshRegime]);

  const onRefresh = useCallback(() => {
    refreshRegime(true);
    if (hasCredentials || useDesktop) sync();
  }, [refreshRegime, sync, hasCredentials, useDesktop]);

  const totalPnl =
    portfolio?.positions.reduce((s, p) => s + (p.unrealizedPnl ?? 0), 0) ?? null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={syncing} onRefresh={onRefresh} tintColor={colors.tertiary} />
        }
      >
        <View style={styles.headerRow}>
          <Text style={styles.h1}>Portfolio</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push('/settings')}
            hitSlop={12}
          >
            <Ionicons name="settings-outline" size={22} color={colors.secondary} />
          </Pressable>
        </View>

        <RegimeCard regime={regime} loading={regimeLoading} source={source} />

        {!hasCredentials && !useDesktop ? (
          <Card style={styles.setupCard}>
            <Text style={styles.cardTitle}>CONNECT INTERACTIVE BROKERS</Text>
            <Text style={styles.bodyText}>
              Read-only portfolio sync via IBKR&apos;s Flex Web Service — a token-based
              reporting API that cannot trade or move money. One-time setup in Client Portal
              (~10 minutes), then your positions appear here as of the prior close.
            </Text>
            <Button title="Set up IBKR sync" onPress={() => router.push('/settings')} />
          </Card>
        ) : (
          <Card style={styles.setupCard}>
            <View style={styles.totalHeader}>
              <Text style={styles.cardTitle}>IBKR PORTFOLIO</Text>
              <Text style={styles.asOf}>
                {portfolio?.asOf
                  ? `as of ${fmtFlexDate(portfolio.asOf)} (prior close)`
                  : 'not synced yet'}
              </Text>
            </View>

            {portfolio ? (
              <>
                <Text style={styles.totalValue}>
                  {fmtMoney(portfolio.totalValue, portfolio.currency)}
                </Text>
                <View style={styles.subRow}>
                  <Text style={styles.subStat}>
                    cash {fmtMoney(portfolio.cash, portfolio.currency)}
                  </Text>
                  {totalPnl != null && (
                    <Text
                      style={[
                        styles.subStat,
                        { color: totalPnl >= 0 ? colors.positive : colors.negative },
                      ]}
                    >
                      unrealized {fmtSigned(totalPnl, 0)}
                    </Text>
                  )}
                </View>
                <View style={styles.positions}>
                  {portfolio.positions.map((p, i) => (
                    <PositionRow
                      key={`${p.ticker}-${i}`}
                      position={p}
                      currency={portfolio.currency}
                      last={i === portfolio.positions.length - 1}
                    />
                  ))}
                  {portfolio.positions.length === 0 && (
                    <Text style={styles.bodyText}>No open positions in the statement.</Text>
                  )}
                </View>
              </>
            ) : (
              <Text style={styles.bodyText}>
                Sync to load your positions{useDesktop ? ' via your desktop' : ' from IBKR'}.
              </Text>
            )}

            {syncing && progress ? <Text style={styles.progress}>{progress}</Text> : null}

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                {credentialsInvalid && (
                  <Button
                    title="Update IBKR credentials"
                    variant="secondary"
                    onPress={() => router.push('/settings')}
                  />
                )}
              </View>
            ) : null}

            <Button
              title={syncing ? 'Syncing…' : 'Sync from IBKR'}
              onPress={sync}
              loading={syncing}
            />
            {lastSyncAt ? (
              <Text style={styles.lastSync}>last sync {timeAgo(lastSyncAt)}</Text>
            ) : null}
          </Card>
        )}

        <DisclaimerBanner compact />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  h1: { fontFamily: fonts.headingBold, fontSize: 26, color: colors.ink },
  setupCard: { gap: spacing.md },
  cardTitle: {
    fontFamily: fonts.heading,
    fontSize: 12,
    letterSpacing: 1.4,
    color: colors.secondary,
  },
  bodyText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    lineHeight: 18,
    color: colors.secondary,
  },
  totalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  asOf: { fontFamily: fonts.mono, fontSize: 10, color: colors.tertiary },
  totalValue: { fontFamily: fonts.monoSemi, fontSize: 30, color: colors.ink },
  subRow: { flexDirection: 'row', gap: spacing.lg },
  subStat: { fontFamily: fonts.mono, fontSize: 12, color: colors.secondary },
  positions: { marginTop: spacing.sm },
  progress: { fontFamily: fonts.mono, fontSize: 11, color: colors.accent },
  errorBox: { gap: spacing.sm },
  errorText: { fontFamily: fonts.sans, fontSize: 12, color: colors.negative },
  lastSync: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.tertiary,
    textAlign: 'center',
  },
});
