import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TerminalCard, TerminalText } from '@/components/TerminalCard';
import { Card } from '@/components/Card';
import { timeAgo } from '@/lib/format';
import { useHistory } from '@/store/history';
import { colors, fonts, spacing } from '@/theme/tokens';

export default function HistoryScreen() {
  const { evaluations, remove, clear } = useHistory();
  const [expanded, setExpanded] = useState<string | null>(null);

  const onClear = () => {
    Alert.alert('Clear history', 'Delete all saved AI evaluations?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete all', style: 'destructive', onPress: () => clear() },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.h1}>History</Text>
          {evaluations.length > 0 && (
            <Pressable accessibilityRole="button" onPress={onClear} hitSlop={8}>
              <Text style={styles.clear}>clear all</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.hint}>
          Past AI evaluations, stored only on this device.
        </Text>

        {evaluations.length === 0 ? (
          <Card>
            <Text style={styles.empty}>
              No evaluations yet. Run &quot;Evaluate my portfolio&quot; or a quick verdict in
              the Advisor tab — results are saved here automatically.
            </Text>
          </Card>
        ) : (
          evaluations.map((e) => {
            const isOpen = expanded === e.id;
            return (
              <Pressable
                key={e.id}
                onPress={() => setExpanded(isOpen ? null : e.id)}
                onLongPress={() =>
                  Alert.alert('Delete evaluation', e.title, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => remove(e.id) },
                  ])
                }
              >
                <TerminalCard label={e.title.toUpperCase()}>
                  <View style={styles.metaRow}>
                    <Text style={styles.meta}>
                      {timeAgo(e.ts)} · {e.engine}
                      {e.regime ? ` · regime: ${e.regime}` : ''}
                    </Text>
                  </View>
                  <TerminalText>
                    {isOpen ? e.output : `${e.output.slice(0, 220)}${e.output.length > 220 ? '…' : ''}`}
                  </TerminalText>
                  {!isOpen && e.output.length > 220 && (
                    <Text style={styles.expandHint}>tap to expand · long-press to delete</Text>
                  )}
                </TerminalCard>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h1: { fontFamily: fonts.headingBold, fontSize: 26, color: colors.ink },
  clear: { fontFamily: fonts.sans, fontSize: 12, color: colors.negative },
  hint: { fontFamily: fonts.sans, fontSize: 11, color: colors.tertiary, marginTop: -spacing.md },
  empty: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.secondary },
  metaRow: { marginBottom: spacing.sm },
  meta: { fontFamily: fonts.mono, fontSize: 10, color: colors.terminalDim },
  expandHint: {
    marginTop: spacing.sm,
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.terminalDim,
  },
});
