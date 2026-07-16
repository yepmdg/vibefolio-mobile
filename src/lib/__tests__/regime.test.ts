import { describe, expect, it } from '@jest/globals';
import { computeRegime } from '../regime';

/** Build a series of `n` closes with a generator. */
function series(n: number, fn: (i: number) => number): number[] {
  return Array.from({ length: n }, (_, i) => fn(i));
}

describe('computeRegime', () => {
  it('returns unknown with fewer than 210 closes', () => {
    expect(computeRegime(series(100, (i) => 100 + i)).regime).toBe('unknown');
    expect(computeRegime([]).regime).toBe('unknown');
    expect(computeRegime(series(209, () => 100)).regime).toBe('unknown');
  });

  it('classifies a steady uptrend as bull', () => {
    // 260 days rising 100 -> 200: above 200DMA, positive 3-month momentum
    const closes = series(260, (i) => 100 + (i * 100) / 259);
    const r = computeRegime(closes);
    expect(r.regime).toBe('bull');
    expect(r.aboveSma200).toBe(true);
    expect(r.mom3mPct).toBeGreaterThan(0);
    expect(r.guidance).toContain('BULL');
  });

  it('classifies a steady downtrend as bear', () => {
    // 260 days falling 200 -> 100: below 200DMA, momentum < -5%
    const closes = series(260, (i) => 200 - (i * 100) / 259);
    const r = computeRegime(closes);
    expect(r.regime).toBe('bear');
    expect(r.aboveSma200).toBe(false);
    expect(r.mom3mPct).toBeLessThan(-5);
    expect(r.guidance).toContain('BEAR');
  });

  it('classifies above-trend with negative momentum as neutral', () => {
    // Long rise 100 -> 200, then a mild 10% pullback over the last 20 days:
    // close still above the 200DMA, but 3-month momentum is negative.
    const closes = [
      ...series(240, (i) => 100 + (i * 100) / 239),
      ...series(20, (i) => 200 - (i + 1)),
    ];
    const r = computeRegime(closes);
    expect(r.aboveSma200).toBe(true);
    expect(r.mom3mPct).toBeLessThan(0);
    expect(r.regime).toBe('neutral');
    expect(r.guidance).toContain('NEUTRAL');
  });

  it('flags below-trend high volatility as bear even with flat momentum', () => {
    // Flat around 100 with violent daily swings in the last month, ending below the SMA.
    const closes = [
      ...series(239, () => 100),
      ...series(21, (i) => (i % 2 === 0 ? 96 : 103)),
    ];
    const r = computeRegime(closes);
    expect(r.aboveSma200).toBe(false);
    expect(r.vol21dPct).toBeGreaterThan(25);
    expect(r.regime).toBe('bear');
  });

  it('computes the exact stats for a constant series (neutral edge case)', () => {
    const r = computeRegime(series(260, () => 100));
    expect(r.spyClose).toBe(100);
    expect(r.sma200).toBe(100);
    expect(r.aboveSma200).toBe(false); // 100 > 100 is false
    expect(r.mom3mPct).toBe(0);
    expect(r.vol21dPct).toBe(0);
    expect(r.regime).toBe('neutral');
  });

  it('matches the desktop momentum definition (close[-1] / close[-63] - 1)', () => {
    // closes[i] = i + 1 so values are 1..260; close[-63] = 198, close[-1] = 260
    const closes = series(260, (i) => i + 1);
    const r = computeRegime(closes);
    const expected = (260 / 198 - 1) * 100;
    expect(r.mom3mPct).toBeCloseTo(Math.round(expected * 10) / 10, 5);
  });
});
