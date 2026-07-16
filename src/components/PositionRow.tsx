import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { FlexPosition } from '../lib/ibkrFlex';
import { fmtMoney, fmtNum, fmtSigned } from '../lib/format';
import { colors, fonts, spacing } from '../theme/tokens';

export function PositionRow({
  position,
  currency,
  last = false,
}: {
  position: FlexPosition;
  currency: string;
  last?: boolean;
}) {
  const pnl = position.unrealizedPnl;
  const pnlColor = pnl == null ? colors.tertiary : pnl >= 0 ? colors.positive : colors.negative;

  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.left}>
        <Text style={styles.ticker}>{position.ticker}</Text>
        <Text style={styles.detail}>
          {fmtNum(position.shares, 0)} sh · avg {fmtNum(position.avgCost)}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.value}>{fmtMoney(position.currentValue, currency)}</Text>
        <Text style={[styles.pnl, { color: pnlColor }]}>
          {pnl == null ? '—' : fmtSigned(pnl, 0)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  left: { gap: 2 },
  ticker: {
    fontFamily: fonts.headingBold,
    fontSize: 15,
    color: colors.ink,
  },
  detail: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.tertiary,
  },
  right: { alignItems: 'flex-end', gap: 2 },
  value: {
    fontFamily: fonts.monoMedium,
    fontSize: 15,
    color: colors.ink,
  },
  pnl: {
    fontFamily: fonts.mono,
    fontSize: 11,
  },
});
