import { describe, expect, it } from '@jest/globals';
import { parseChart, parseNews, YahooError } from '../yahoo';

const DAY = 24 * 60 * 60;
// 2026-07-15 16:00 UTC-ish anchor for the fixtures
const T0 = 1784131200;

function chartFixture({
  price = 212.5,
  lastBarSameDay = true,
  closes = [200.1, 205.3, null, 208.8, 210.0, 212.5] as Array<number | null>,
  meta = {} as Record<string, unknown>,
} = {}) {
  const timestamps = closes.map((_, i) => T0 - (closes.length - 1 - i) * DAY);
  return {
    chart: {
      result: [
        {
          meta: {
            currency: 'USD',
            symbol: 'AAPL',
            shortName: 'Apple Inc.',
            regularMarketPrice: price,
            regularMarketTime: lastBarSameDay ? T0 + 3600 : T0 + 3 * DAY,
            fiftyTwoWeekHigh: 230.1,
            fiftyTwoWeekLow: 150.2,
            ...meta,
          },
          timestamp: timestamps,
          indicators: { quote: [{ close: closes }] },
        },
      ],
      error: null,
    },
  };
}

describe('parseChart', () => {
  it('parses price, name, currency and filters null closes', () => {
    const q = parseChart(chartFixture(), 'AAPL');
    expect(q.ticker).toBe('AAPL');
    expect(q.name).toBe('Apple Inc.');
    expect(q.currency).toBe('USD');
    expect(q.price).toBe(212.5);
    expect(q.closes).toEqual([200.1, 205.3, 208.8, 210.0, 212.5]); // null removed
  });

  it('computes day change vs the PREVIOUS bar when the last bar is the current session', () => {
    const q = parseChart(chartFixture({ lastBarSameDay: true }), 'AAPL');
    expect(q.previousClose).toBe(210.0);
    expect(q.change).toBeCloseTo(2.5, 10);
    expect(q.changePct).toBeCloseTo((212.5 / 210 - 1) * 100, 10);
  });

  it('computes day change vs the LAST bar when the market time is a later day', () => {
    const q = parseChart(chartFixture({ lastBarSameDay: false }), 'AAPL');
    expect(q.previousClose).toBe(212.5);
  });

  it('prefers meta.previousClose when present', () => {
    const q = parseChart(chartFixture({ meta: { previousClose: 211.11 } }), 'AAPL');
    expect(q.previousClose).toBe(211.11);
    expect(q.change).toBeCloseTo(212.5 - 211.11, 10);
  });

  it('uses meta 52-week bounds, falling back to closes min/max', () => {
    const withMeta = parseChart(chartFixture(), 'AAPL');
    expect(withMeta.high52).toBe(230.1);
    expect(withMeta.low52).toBe(150.2);

    const noMeta = parseChart(
      chartFixture({ meta: { fiftyTwoWeekHigh: undefined, fiftyTwoWeekLow: undefined } }),
      'AAPL',
    );
    expect(noMeta.high52).toBe(212.5);
    expect(noMeta.low52).toBe(200.1);
  });

  it('throws YahooError on error documents', () => {
    const errorDoc = {
      chart: { result: null, error: { code: 'Not Found', description: 'No data found, symbol may be delisted' } },
    };
    expect(() => parseChart(errorDoc, 'NOPE')).toThrow(YahooError);
    expect(() => parseChart(errorDoc, 'NOPE')).toThrow(/No data found/);
  });

  it('throws YahooError when the result is missing', () => {
    expect(() => parseChart({ chart: { result: [] } }, 'X')).toThrow(YahooError);
    expect(() => parseChart({}, 'X')).toThrow(YahooError);
  });
});

describe('parseNews', () => {
  const NOW = 1784131200000; // ms

  const searchFixture = {
    news: [
      { title: 'Fresh headline', publisher: 'Reuters', providerPublishTime: NOW / 1000 - 2 * 3600, link: 'https://example.com/a' },
      { title: 'Three days old', publisher: 'Bloomberg', providerPublishTime: NOW / 1000 - 3 * 86400, link: 'https://example.com/b' },
      { title: 'Too old (10 days)', publisher: 'WSJ', providerPublishTime: NOW / 1000 - 10 * 86400, link: 'https://example.com/c' },
      { title: '', publisher: 'Empty title skipped', providerPublishTime: NOW / 1000 - 3600, link: 'https://example.com/d' },
      { publisher: 'No title skipped', providerPublishTime: NOW / 1000 - 3600, link: 'https://example.com/e' },
    ],
  };

  it('keeps only items from the last 7 days, sorted newest first', () => {
    const items = parseNews(searchFixture, NOW);
    expect(items.map((n) => n.title)).toEqual(['Fresh headline', 'Three days old']);
    expect(items[0].publisher).toBe('Reuters');
    expect(items[0].publishedAt).toBe(NOW - 2 * 3600 * 1000);
    expect(items[0].url).toBe('https://example.com/a');
  });

  it('respects a custom max age window', () => {
    const items = parseNews(searchFixture, NOW, 14);
    expect(items).toHaveLength(3);
  });

  it('returns [] for missing or empty news', () => {
    expect(parseNews({}, NOW)).toEqual([]);
    expect(parseNews({ news: [] }, NOW)).toEqual([]);
    expect(parseNews(null, NOW)).toEqual([]);
  });
});
