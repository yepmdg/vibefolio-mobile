/**
 * Yahoo Finance public endpoints — quotes, 1y daily closes (for sparklines,
 * 52-week range and the market-regime computation) and 7-day news headlines.
 *
 * No API key. Endpoints:
 *   https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?range=1y&interval=1d
 *   https://query1.finance.yahoo.com/v1/finance/search?q={ticker}&newsCount=10&quotesCount=0
 */

const CHART_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';
const SEARCH_BASE = 'https://query1.finance.yahoo.com/v1/finance/search';

/** Yahoo throttles unknown/empty user agents aggressively. */
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  Accept: 'application/json',
};

export class YahooError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'YahooError';
  }
}

export interface Quote {
  ticker: string;
  name: string | null;
  price: number;
  previousClose: number | null;
  change: number | null;
  changePct: number | null;
  currency: string | null;
  high52: number | null;
  low52: number | null;
  /** Daily closes, oldest -> newest, nulls removed. ~251 points for range=1y. */
  closes: number[];
  /** Epoch seconds of the latest market data point. */
  marketTime: number | null;
}

export interface NewsItem {
  title: string;
  publisher: string;
  /** Epoch milliseconds. */
  publishedAt: number;
  url: string;
}

// ---------------------------------------------------------------------------
// Pure parsers (unit-tested)
// ---------------------------------------------------------------------------

interface ChartMeta {
  currency?: string;
  symbol?: string;
  shortName?: string;
  longName?: string;
  regularMarketPrice?: number;
  regularMarketTime?: number;
  previousClose?: number;
  chartPreviousClose?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
}

interface ChartResponse {
  chart?: {
    result?: Array<{
      meta?: ChartMeta;
      timestamp?: Array<number | null>;
      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
    }> | null;
    error?: { code?: string; description?: string } | null;
  };
}

function sameUtcDay(aSec: number, bSec: number): boolean {
  const a = new Date(aSec * 1000);
  const b = new Date(bSec * 1000);
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

/** Parse a v8 chart response into a Quote. Throws YahooError on error docs. */
export function parseChart(json: unknown, ticker: string): Quote {
  const body = json as ChartResponse;
  const error = body?.chart?.error;
  if (error) {
    throw new YahooError(
      `Yahoo error for ${ticker}: ${error.description ?? error.code ?? 'unknown'}`,
    );
  }
  const result = body?.chart?.result?.[0];
  if (!result) throw new YahooError(`No chart data for ${ticker}.`);

  const meta = result.meta ?? {};
  const rawCloses = result.indicators?.quote?.[0]?.close ?? [];
  const rawTimestamps = result.timestamp ?? [];

  const closes: number[] = [];
  const timestamps: number[] = [];
  rawCloses.forEach((c, i) => {
    if (typeof c === 'number' && Number.isFinite(c)) {
      closes.push(c);
      const ts = rawTimestamps[i];
      timestamps.push(typeof ts === 'number' ? ts : 0);
    }
  });

  const price = meta.regularMarketPrice ?? closes[closes.length - 1];
  if (typeof price !== 'number' || !Number.isFinite(price)) {
    throw new YahooError(`No price for ${ticker}.`);
  }

  // Previous close for the day change: prefer meta.previousClose; otherwise
  // pick the right bar depending on whether the last bar is today's session.
  let previousClose: number | null = meta.previousClose ?? null;
  if (previousClose === null && closes.length >= 2) {
    const lastTs = timestamps[timestamps.length - 1];
    const marketTs = meta.regularMarketTime ?? 0;
    const lastBarIsCurrentSession = lastTs > 0 && marketTs > 0 && sameUtcDay(lastTs, marketTs);
    previousClose = lastBarIsCurrentSession
      ? closes[closes.length - 2]
      : closes[closes.length - 1];
  }

  const change = previousClose !== null ? price - previousClose : null;
  const changePct =
    previousClose !== null && previousClose !== 0 ? (price / previousClose - 1) * 100 : null;

  const high52 =
    meta.fiftyTwoWeekHigh ?? (closes.length > 0 ? Math.max(...closes) : null);
  const low52 =
    meta.fiftyTwoWeekLow ?? (closes.length > 0 ? Math.min(...closes) : null);

  return {
    ticker: (meta.symbol ?? ticker).toUpperCase(),
    name: meta.shortName ?? meta.longName ?? null,
    price,
    previousClose,
    change,
    changePct,
    currency: meta.currency ?? null,
    high52,
    low52,
    closes,
    marketTime: meta.regularMarketTime ?? null,
  };
}

interface SearchResponse {
  news?: Array<{
    title?: string;
    publisher?: string;
    providerPublishTime?: number; // epoch seconds
    link?: string;
  }>;
}

/** Parse the search endpoint's news array, keeping items from the last `maxAgeDays`. */
export function parseNews(json: unknown, nowMs: number, maxAgeDays = 7): NewsItem[] {
  const items = (json as SearchResponse)?.news ?? [];
  const cutoff = nowMs - maxAgeDays * 24 * 60 * 60 * 1000;
  return items
    .filter((n) => typeof n.title === 'string' && n.title.length > 0)
    .map((n) => ({
      title: n.title as string,
      publisher: n.publisher ?? 'Unknown',
      publishedAt: (n.providerPublishTime ?? 0) * 1000,
      url: n.link ?? '',
    }))
    .filter((n) => n.publishedAt >= cutoff && n.publishedAt <= nowMs + 60 * 60 * 1000)
    .sort((a, b) => b.publishedAt - a.publishedAt);
}

// ---------------------------------------------------------------------------
// Fetchers
// ---------------------------------------------------------------------------

async function getJson(url: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers: HEADERS });
  } catch (e) {
    throw new YahooError(`Network error: ${String(e)}`);
  }
  if (res.status === 429) throw new YahooError('Rate limited by Yahoo — try again shortly.');
  if (!res.ok) throw new YahooError(`Yahoo returned HTTP ${res.status}.`);
  return res.json();
}

/** Live quote + 1y daily closes (sparkline / 52w range / regime input). */
export async function fetchQuote(ticker: string): Promise<Quote> {
  const url = `${CHART_BASE}/${encodeURIComponent(ticker)}?range=1y&interval=1d`;
  return parseChart(await getJson(url), ticker);
}

/** Quotes for several tickers, fetched sequentially in small batches to stay polite. */
export async function fetchQuotes(tickers: string[]): Promise<Record<string, Quote>> {
  const out: Record<string, Quote> = {};
  const BATCH = 4;
  for (let i = 0; i < tickers.length; i += BATCH) {
    const batch = tickers.slice(i, i + BATCH);
    const results = await Promise.allSettled(batch.map((t) => fetchQuote(t)));
    results.forEach((r, j) => {
      if (r.status === 'fulfilled') out[batch[j].toUpperCase()] = r.value;
    });
  }
  return out;
}

/** Headlines from the last 7 days for a ticker. */
export async function fetchNews(ticker: string, maxAgeDays = 7): Promise<NewsItem[]> {
  const url = `${SEARCH_BASE}?q=${encodeURIComponent(ticker)}&newsCount=10&quotesCount=0`;
  return parseNews(await getJson(url), Date.now(), maxAgeDays);
}
