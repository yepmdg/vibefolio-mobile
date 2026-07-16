import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import type { Regime } from '../lib/regime';
import { fmtNum, fmtPct } from '../lib/format';
import { colors, fonts, radius, spacing } from '../theme/tokens';
import { Card } from './Card';

const BADGE: Record<string, { label: string; color: string }> = {
  bull: { label: 'BULL', color: colors.positive },
  neutral: { label: 'NEUTRAL', color: colors.secondary },
  bear: { label: 'BEAR', color: colors.negative },
  unknown: { label: 'UNKNOWN', color: colors.tertiary },
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

/**
 * Deterministic market-regime gate (SPY trend / momentum / vol) — the
 * no-LLM risk signal ported from the desktop pipeline, shown on Home.
 */
export function RegimeCard({
  regime,
  loading,
  source,
}: {
  regime: Regime | null;
  loading: boolean;
  source: 'device' | 'desktop' | null;
}) {
  const badge = BADGE[regime?.regime ?? 'unknown'];

  return (
    <Card>
      <View style={styles.headerRow}>
        <Text style={styles.title}>MARKET REGIME</Text>
        {loading ? (
          <ActivityIndicator size="small" color={colors.tertiary} />
        ) : (
          <View style={[styles.badge, { borderColor: badge.color }]}>
            <Text style={[styles.badgeText, { color: badge.color }]}>{badge.label}</Text>
          </View>
        )}
      </View>

      {regime && regime.regime !== 'unknown' ? (
        <>
          <View style={styles.statsRow}>
            <Stat label="SPY" value={fmtNum(regime.spyClose)} />
            <Stat label="200DMA" value={fmtNum(regime.sma200)} />
            <Stat label="3M MOM" value={fmtPct(regime.mom3mPct)} />
            <Stat label="21D VOL" value={`${fmtNum(regime.vol21dPct, 1)}%`} />
          </View>
          <Text style={styles.guidance} numberOfLines={3}>
            {regime.guidance.replace(/^MARKET REGIME: [A-Z/-]+ /, '')}
          </Text>
        </>
      ) : (
        <Text style={styles.guidance}>
          {loading ? 'Computing from SPY history...' : 'Regime unavailable — pull to refresh.'}
        </Text>
      )}

      <Text style={styles.source}>
        Deterministic — SPY vs 200-day trend, 3-mo momentum, 21-day vol. No AI involved.
        {source === 'desktop' ? ' Source: desktop.' : ''}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 12,
    letterSpacing: 1.4,
    color: colors.secondary,
  },
  badge: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: fonts.monoSemi,
    fontSize: 11,
    letterSpacing: 1,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  stat: { gap: 2 },
  statLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.tertiary,
  },
  statValue: {
    fontFamily: fonts.monoMedium,
    fontSize: 14,
    color: colors.ink,
  },
  guidance: {
    fontFamily: fonts.sans,
    fontSize: 12,
    lineHeight: 17,
    color: colors.secondary,
  },
  source: {
    marginTop: spacing.sm,
    fontFamily: fonts.sans,
    fontSize: 10,
    color: colors.tertiary,
  },
});
