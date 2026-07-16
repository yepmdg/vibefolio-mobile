import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, DISCLAIMER, fonts, radius, spacing } from '../theme/tokens';

/** The prominent recurring disclaimer — shown in the Advisor tab and on Home. */
export function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return <Text style={styles.compact}>{DISCLAIMER} Read-only — this app cannot trade.</Text>;
  }
  return (
    <View style={styles.banner}>
      <Text style={styles.title}>{DISCLAIMER}</Text>
      <Text style={styles.body}>
        AI output can be wrong. Nothing here is a recommendation to buy or sell securities.
        This app is read-only: it cannot place orders or move money.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.accent,
    padding: spacing.md,
    gap: 4,
  },
  title: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.accent,
  },
  body: {
    fontFamily: fonts.sans,
    fontSize: 11,
    lineHeight: 15,
    color: colors.secondary,
  },
  compact: {
    fontFamily: fonts.sans,
    fontSize: 10,
    color: colors.tertiary,
    textAlign: 'center',
  },
});
