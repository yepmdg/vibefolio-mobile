/**
 * Market regime detection — a deterministic, non-LLM risk gate.
 *
 * Direct TypeScript port of the desktop pipeline/regime.py, fed by Yahoo
 * chart data instead of yfinance. The strongest finding in the 2025-2026
 * evaluation literature (FINSABER, StockBench) is that LLM stock-pickers fail
 * at regime shifts: too conservative in bull markets, too aggressive in
 * downturns. The computed regime is injected into every Advisor prompt.
 * No LLM involved — the gate cannot hallucinate.
 *
 * Signals:
 *   - trend:    SPY close vs 200-day SMA
 *   - momentum: 3-month SPY return (63 trading days)
 *   - vol:      21-day realized volatility, annualized
 */

import { fetchQuote } from './yahoo';

export type RegimeKind = 'bull' | 'neutral' | 'bear' | 'unknown';

export interface Regime {
  regime: RegimeKind;
  spyClose?: number;
  sma200?: number;
  aboveSma200?: boolean;
  mom3mPct?: number;
  vol21dPct?: number;
  guidance: string;
  /** Epoch ms when computed (fetch path only). */
  computedAt?: number;
}

export const REGIME_GUIDANCE: Record<RegimeKind, string> = {
  bull:
    'MARKET REGIME: BULL (SPY above its 200-day average with positive 3-month ' +
    'momentum). Momentum and growth picks are supported. Do not hide in ' +
    'defensive names out of excess caution — under-aggression in bull markets ' +
    'is a documented LLM failure mode.',
  neutral:
    'MARKET REGIME: NEUTRAL/MIXED (trend and momentum disagree). Balance the ' +
    'portfolio between secular growers and quality compounders with real free ' +
    'cash flow. Avoid concentrating in a single macro narrative.',
  bear:
    'MARKET REGIME: BEAR/HIGH-RISK (SPY below its 200-day average and/or ' +
    'volatility elevated). Over-aggression in downturns is a documented LLM ' +
    'failure mode. Favour balance-sheet strength, earnings resilience and ' +
    'reasonable valuations; cap any single speculative thesis at one position.',
  unknown: '',
};

function round(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/**
 * Classify the market regime from daily SPY closes (oldest -> newest).
 * Pure and deterministic; needs >= 210 closes, otherwise returns "unknown".
 *
 * Matches pipeline/regime.py exactly:
 *   sma200  = mean of the last 200 closes
 *   mom_3m  = close[-1] / close[-63] - 1        (pandas iloc[-63])
 *   vol_21d = stdev(last 21 daily returns, ddof=1) * sqrt(252)
 */
export function computeRegime(closes: number[]): Regime {
  if (!Array.isArray(closes) || closes.length < 210) {
    return { regime: 'unknown', guidance: '' };
  }

  const n = closes.length;
  const close = closes[n - 1];

  const last200 = closes.slice(n - 200);
  const sma200 = last200.reduce((a, b) => a + b, 0) / 200;

  const mom3m = closes[n - 1] / closes[n - 63] - 1;

  // Last 21 daily returns (needs 22 closes), sample stdev (ddof=1) like pandas
  const rets: number[] = [];
  for (let i = n - 21; i < n; i++) {
    rets.push(closes[i] / closes[i - 1] - 1);
  }
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance =
    rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1);
  const vol21d = Math.sqrt(variance) * Math.sqrt(252);

  const above = close > sma200;
  let regime: RegimeKind;
  if (above && mom3m > 0) {
    regime = 'bull';
  } else if (!above && (mom3m < -0.05 || vol21d > 0.25)) {
    regime = 'bear';
  } else {
    regime = 'neutral';
  }

  return {
    regime,
    spyClose: round(close, 2),
    sma200: round(sma200, 2),
    aboveSma200: above,
    mom3mPct: round(mom3m * 100, 1),
    vol21dPct: round(vol21d * 100, 1),
    guidance: REGIME_GUIDANCE[regime],
  };
}

/** Fetch SPY closes from Yahoo and classify. Returns "unknown" on failure. */
export async function fetchRegime(): Promise<Regime> {
  try {
    const spy = await fetchQuote('SPY');
    const regime = computeRegime(spy.closes);
    return { ...regime, computedAt: Date.now() };
  } catch {
    return { regime: 'unknown', guidance: '', computedAt: Date.now() };
  }
}
