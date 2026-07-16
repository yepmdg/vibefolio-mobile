/** Number / date formatting helpers. All rendered numbers use the mono font. */

export function fmtMoney(v: number | null | undefined, currency = 'USD'): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2,
    }).format(v);
  } catch {
    return `${currency} ${v.toFixed(2)}`;
  }
}

export function fmtNum(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return v.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtSigned(v: number | null | undefined, digits = 2, suffix = ''): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const sign = v > 0 ? '+' : '';
  return `${sign}${fmtNum(v, digits)}${suffix}`;
}

export function fmtPct(v: number | null | undefined, digits = 1): string {
  return fmtSigned(v, digits, '%');
}

/** Flex report dates arrive as yyyyMMdd. */
export function fmtFlexDate(yyyymmdd: string | null | undefined): string {
  if (!yyyymmdd) return '—';
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(yyyymmdd);
  if (!m) return yyyymmdd;
  return `${m[3]}.${m[2]}.${m[1].slice(2)}`;
}

export function timeAgo(epochMs: number | null | undefined): string {
  if (!epochMs) return '—';
  const s = Math.max(0, Math.floor((Date.now() - epochMs) / 1000));
  if (s < 60) return 'just now';
  const min = Math.floor(s / 60);
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
