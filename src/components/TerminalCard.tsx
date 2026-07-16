import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, DISCLAIMER, fonts, radius, spacing } from '../theme/tokens';

/**
 * The signature element: AI output areas are ink-black "terminal" cards set
 * into the white UI — the one dark element. Every AI output carries the
 * compliance footer.
 */
export function TerminalCard({
  label = 'VIBEFOLIO AI',
  children,
  style,
}: {
  label?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.header}>
        <View style={styles.dot} />
        <Text style={styles.label}>{label}</Text>
      </View>
      {children}
      <View style={styles.footer}>
        <Text style={styles.footerText}>{DISCLAIMER}</Text>
      </View>
    </View>
  );
}

/** Mono light body text for terminal cards. */
export function TerminalText({ children }: { children: React.ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.terminalBg,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.terminalBorder,
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.terminalAccent,
  },
  label: {
    fontFamily: fonts.monoMedium,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.terminalDim,
  },
  body: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 20,
    color: colors.terminalText,
  },
  footer: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.terminalBorder,
  },
  footerText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.terminalDim,
  },
});
