import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Card } from '@/components/Card';
import { Sparkline } from '@/components/Sparkline';
import { fmtNum, fmtPct, timeAgo } from '@/lib/format';
import { MAX_TICKERS, useWatchlist } from '@/store/watchlist';
import { colors, fonts, spacing } from '@/theme/tokens';

export default function WatchlistScreen() {
  const { tickers, quotes, news, refreshing, error, add, remove, refresh, loadNews } =
    useWatchlist();
  const [input, setInput] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onAdd = async () => {
    if (!input.trim()) return;
    const err = await add(input);
    if (err) Alert.alert('Watchlist', err);
    else setInput('');
  };

  const onToggle = (ticker: string) => {
    const next = expanded === ticker ? null : ticker;
    setExpanded(next);
    if (next && !news[next]) loadNews(next);
  };

  const onRemove = (ticker: string) => {
    Alert.alert('Remove ticker', `Remove ${ticker} from the watchlist?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove(ticker) },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.tertiary} />
        }
      >
        <Text style={styles.h1}>Watchlist</Text>

        <View style={styles.addRow}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={onAdd}
            placeholder="Add ticker (e.g. ASML)"
            placeholderTextColor={colors.tertiary}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
          />
          <Pressable accessibilityRole="button" style={styles.addBtn} onPress={onAdd}>
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </Pressable>
        </View>
        <Text style={styles.hint}>
          {tickers.length}/{MAX_TICKERS} tickers · live quotes + 7-day headlines from Yahoo Finance
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Card style={styles.listCard}>
          {tickers.map((t, i) => {
            const q = quotes[t];
            const isUp = (q?.changePct ?? 0) >= 0;
            const isOpen = expanded === t;
            return (
              <View key={t} style={i < tickers.length - 1 || isOpen ? styles.rowBorder : null}>
                <Pressable
                  style={styles.row}
                  onPress={() => onToggle(t)}
                  onLongPress={() => onRemove(t)}
                >
                  <View style={styles.rowLeft}>
                    <Text style={styles.ticker}>{t}</Text>
                    <Text style={styles.name} numberOfLines={1}>
                      {q?.name ?? '—'}
                    </Text>
                  </View>
                  <Sparkline
                    values={q?.closes ?? []}
                    stroke={isUp ? colors.positive : colors.negative}
                  />
                  <View style={styles.rowRight}>
                    <Text style={styles.price}>{q ? fmtNum(q.price) : '—'}</Text>
                    <Text
                      style={[
                        styles.change,
                        { color: q ? (isUp ? colors.positive : colors.negative) : colors.tertiary },
                      ]}
                    >
                      {q ? fmtPct(q.changePct) : ''}
                    </Text>
                  </View>
                </Pressable>

                {isOpen && (
                  <View style={styles.newsBox}>
                    <View style={styles.rangeRow}>
                      <Text style={styles.rangeText}>
                        52w {q ? `${fmtNum(q.low52)} – ${fmtNum(q.high52)}` : '—'}
                      </Text>
                      <Pressable accessibilityRole="button" onPress={() => onRemove(t)} hitSlop={8}>
                        <Text style={styles.removeText}>remove</Text>
                      </Pressable>
                    </View>
                    {news[t] === undefined ? (
                      <Text style={styles.newsMeta}>Loading headlines…</Text>
                    ) : news[t].length === 0 ? (
                      <Text style={styles.newsMeta}>No headlines in the last 7 days.</Text>
                    ) : (
                      news[t].slice(0, 5).map((item, j) => (
                        <Pressable
                          key={j}
                          onPress={() => item.url && Linking.openURL(item.url)}
                          style={styles.newsItem}
                        >
                          <Text style={styles.newsTitle}>{item.title}</Text>
                          <Text style={styles.newsMeta}>
                            {item.publisher} · {timeAgo(item.publishedAt)}
                          </Text>
                        </Pressable>
                      ))
                    )}
                  </View>
                )}
              </View>
            );
          })}
          {tickers.length === 0 && (
            <Text style={styles.hint}>Add 5–30 tickers you want to follow.</Text>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  h1: { fontFamily: fonts.headingBold, fontSize: 26, color: colors.ink },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontFamily: fonts.mono,
    fontSize: 14,
    color: colors.ink,
  },
  addBtn: {
    width: 46,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { fontFamily: fonts.sans, fontSize: 11, color: colors.tertiary },
  error: { fontFamily: fonts.sans, fontSize: 12, color: colors.negative },
  listCard: { paddingVertical: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLeft: { flex: 1, gap: 2 },
  ticker: { fontFamily: fonts.headingBold, fontSize: 15, color: colors.ink },
  name: { fontFamily: fonts.sans, fontSize: 10, color: colors.tertiary },
  rowRight: { alignItems: 'flex-end', gap: 2, minWidth: 72 },
  price: { fontFamily: fonts.monoMedium, fontSize: 15, color: colors.ink },
  change: { fontFamily: fonts.mono, fontSize: 11 },
  newsBox: { paddingBottom: spacing.md, gap: spacing.sm },
  rangeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rangeText: { fontFamily: fonts.mono, fontSize: 11, color: colors.secondary },
  removeText: { fontFamily: fonts.sans, fontSize: 11, color: colors.negative },
  newsItem: { gap: 1 },
  newsTitle: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: colors.ink },
  newsMeta: { fontFamily: fonts.mono, fontSize: 10, color: colors.tertiary },
});
