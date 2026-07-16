/**
 * Advisor prompts — mobile adaptations of the desktop pipeline prompts.
 *
 * - MOBILE_REBALANCE_PROMPT adapts REBALANCE_PROMPT from pipeline/ibkr.py,
 *   with a much shorter output format suited to a small on-device model
 *   and a phone screen.
 * - QUICK_VERDICT_PROMPT compresses the bull / bear / judge debate from
 *   pipeline/debate.py into a single call capped at ~200 tokens.
 *
 * Every AI output rendered in the app carries the disclaimer footer:
 * "Educational tool. Not financial advice."
 */

import type { FlexPosition } from './ibkrFlex';
import type { NewsItem, Quote } from './yahoo';
import type { Regime } from './regime';

export const ADVISOR_SYSTEM_PROMPT =
  'You are a concise, objective equity research assistant. You produce educational analysis only — never financial advice, never orders. Be specific and data-driven. Where your memory conflicts with the live data provided, trust the live data.';

export const MOBILE_REBALANCE_PROMPT = `You are a ruthless, objective portfolio advisor. Single mandate: help this investor BEAT THE S&P 500 (SPY) over the next 12 months.

Methodology:
- HUNT CATEGORY ERRORS: stocks mispriced by narrative confusion (e.g. sold off on AI-disruption fear when it is actually an AI enabler).
- 12-24 MONTH THESES over trades; structural advantages, pricing power, backlog visibility.
- CONCENTRATION over diversification; ruthless reallocation — capital always in its highest-conviction use.

{regime_guidance}

Current portfolio (total {currency} {total}, positions as of prior close):
{positions}

Live quotes today:
{quotes}

Respond in EXACTLY this format and nothing else. Keep the whole answer under 220 words.

## Top 3 Actions
1. [BUY/ADD/TRIM/EXIT/HOLD] TICKER — one-line thesis vs SPY
2. [ACTION] TICKER — thesis
3. [ACTION] TICKER — thesis

## Watch
- TICKER — potential category error and the entry condition

## Portfolio vs SPY
2-3 sentences: does this portfolio beat SPY over 12 months, the key driver, and what kills the thesis.`;

export const QUICK_VERDICT_PROMPT = `You are three agents in one pass — a bull analyst, a bear short-seller, and a judge — debating {ticker} for the NEXT 12 MONTHS vs the S&P 500 (SPY, baseline ~12%/year).

{regime_guidance}

Live data (trust this over memory):
{data}

Respond in EXACTLY this format, max 150 words total:
BULL: the strongest case it beats SPY (category error, structural moat, or earnings acceleration) — 2 sentences.
BEAR: the strongest case it lags SPY (thesis priced in, growth decelerating, competition) — 2 sentences.
VERDICT: BEATS SPY or LAGS SPY (p=0.XX) — one sentence with the single decisive factor.`;

// ---------------------------------------------------------------------------
// Prompt data formatting
// ---------------------------------------------------------------------------

function n(v: number | null | undefined, digits = 2): string {
  return v === null || v === undefined ? 'N/A' : v.toFixed(digits);
}

export function formatPositionsForPrompt(positions: FlexPosition[], total: number): string {
  if (positions.length === 0) return '(no positions)';
  return positions
    .map((p) => {
      const pct =
        p.pctOfPortfolio ?? (total > 0 && p.currentValue != null ? (p.currentValue / total) * 100 : null);
      return `- ${p.ticker}: ${n(p.shares, 0)} sh @ avg ${n(p.avgCost)} | value ${n(p.currentValue, 0)} (${n(pct, 1)}% of pf) | unrealized P&L ${n(p.unrealizedPnl, 0)}`;
    })
    .join('\n');
}

export function formatQuotesForPrompt(quotes: Record<string, Quote>): string {
  const rows = Object.values(quotes);
  if (rows.length === 0) return '(no live quotes)';
  return rows
    .map(
      (q) =>
        `- ${q.ticker}: ${n(q.price)} (${q.changePct != null && q.changePct >= 0 ? '+' : ''}${n(q.changePct, 1)}% today) | 52w ${n(q.low52)}-${n(q.high52)}`,
    )
    .join('\n');
}

export function formatQuoteDataForPrompt(quote: Quote, news: NewsItem[]): string {
  const pos52 =
    quote.high52 != null && quote.low52 != null && quote.high52 !== quote.low52
      ? ((quote.price - quote.low52) / (quote.high52 - quote.low52)) * 100
      : null;
  const lines = [
    `Ticker: ${quote.ticker}${quote.name ? ` | ${quote.name}` : ''}`,
    `Price: ${n(quote.price)} ${quote.currency ?? ''} | Day change: ${quote.changePct != null && quote.changePct >= 0 ? '+' : ''}${n(quote.changePct, 2)}%`,
    `52w range: ${n(quote.low52)} - ${n(quote.high52)} (currently at ${n(pos52, 0)}% of range)`,
  ];
  if (news.length > 0) {
    lines.push("THIS WEEK'S NEWS (last 7 days — older news is priced in):");
    news.slice(0, 5).forEach((item) => lines.push(`• ${item.title} (${item.publisher})`));
  } else {
    lines.push('No headlines in the last 7 days.');
  }
  return lines.join('\n');
}

export function regimeGuidanceForPrompt(regime: Regime | null): string {
  if (!regime || regime.regime === 'unknown' || !regime.guidance) {
    return 'MARKET REGIME: unavailable — be balanced and explicit about macro uncertainty.';
  }
  return regime.guidance;
}

export function buildRebalancePrompt(args: {
  positions: FlexPosition[];
  total: number;
  currency: string;
  quotes: Record<string, Quote>;
  regime: Regime | null;
}): string {
  return MOBILE_REBALANCE_PROMPT.replace('{regime_guidance}', regimeGuidanceForPrompt(args.regime))
    .replace('{currency}', args.currency)
    .replace('{total}', Math.round(args.total).toLocaleString('en-US'))
    .replace('{positions}', formatPositionsForPrompt(args.positions, args.total))
    .replace('{quotes}', formatQuotesForPrompt(args.quotes));
}

export function buildQuickVerdictPrompt(args: {
  quote: Quote;
  news: NewsItem[];
  regime: Regime | null;
}): string {
  return QUICK_VERDICT_PROMPT.replace('{ticker}', args.quote.ticker)
    .replace('{regime_guidance}', regimeGuidanceForPrompt(args.regime))
    .replace('{data}', formatQuoteDataForPrompt(args.quote, args.news));
}
