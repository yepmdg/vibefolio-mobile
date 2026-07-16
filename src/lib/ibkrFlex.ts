/**
 * IBKR Flex Web Service client — pure HTTPS, mobile-friendly, structurally read-only.
 *
 * TypeScript reimplementation of the desktop pipeline/ibkr_api.py:
 *   1. SendRequest (t=token, q=queryId, v=3)  -> ReferenceCode
 *   2. Poll GetStatement (t=token, q=referenceCode, v=3) until the statement XML is ready
 *   3. Parse OpenPosition / CashReportCurrency / EquitySummaryByReportDateInBase attributes
 *
 * The Flex token grants report reading ONLY — it cannot trade or move money.
 * Data is end-of-day (positions as of the prior close); the UI labels it as such.
 */

import { XMLParser } from 'fast-xml-parser';

export const FLEX_BASE =
  'https://ndcdyn.interactivebrokers.com/AccountManagement/FlexWebService';

/** IBKR's Flex service rejects requests without a "known" User-Agent. */
const HEADERS = { 'User-Agent': 'Java/1.8' };

/** IBKR Flex error codes worth translating for the user. */
export const ERROR_HINTS: Record<string, string> = {
  '1003': 'Statement is not available — check the Query ID.',
  '1005': 'Rate limited by IBKR — wait 60 seconds and try again.',
  '1012': 'Token has expired — generate a new one in Client Portal.',
  '1015': 'Token is invalid — check for typos.',
  '1018': "Statement generation failed on IBKR's side — try again in a minute.",
  '1019': 'Statement is still being generated — try again shortly.',
  '1020': 'Invalid request or unable to validate — check token and Query ID.',
};

/**
 * Codes that mean the token / query ID themselves are wrong or expired —
 * the app uses this to prompt the user to update their saved credentials.
 */
export const INVALID_CREDENTIAL_CODES = new Set(['1003', '1012', '1015', '1020']);

export class FlexError extends Error {
  readonly code: string;

  constructor(message: string, code = '') {
    super(message);
    this.name = 'FlexError';
    this.code = code;
  }

  get credentialsInvalid(): boolean {
    return INVALID_CREDENTIAL_CODES.has(this.code);
  }
}

export interface FlexPosition {
  ticker: string;
  lastPrice: number | null;
  dailyChange: number | null;
  shares: number | null;
  currentValue: number | null;
  unrealizedPnl: number | null;
  avgCost: number | null;
  pctOfPortfolio: number | null;
  currency: string | null;
  assetClass: string | null;
}

export interface FlexPortfolio {
  positions: FlexPosition[];
  totalValue: number;
  currency: string;
  cash: number;
  /** Report date (yyyyMMdd) — Flex data is as of the prior close. */
  asOf: string | null;
}

// ---------------------------------------------------------------------------
// XML parsing
// ---------------------------------------------------------------------------

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

type XmlNode = Record<string, unknown>;

function parseXml(text: string): XmlNode {
  try {
    return parser.parse(text) as XmlNode;
  } catch {
    throw new FlexError('IBKR returned an unreadable response.');
  }
}

/**
 * Recursively collect every element named `tag` anywhere in the parsed
 * document — equivalent to Python's ElementTree root.iter(tag). Flex queries
 * vary by user, so we tolerate whatever extra sections the query includes.
 */
function collect(node: unknown, tag: string, out: XmlNode[] = []): XmlNode[] {
  if (Array.isArray(node)) {
    for (const item of node) collect(item, tag, out);
    return out;
  }
  if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as XmlNode)) {
      if (key === tag) {
        if (Array.isArray(value)) {
          for (const v of value) {
            if (v !== null && typeof v === 'object') out.push(v as XmlNode);
          }
        } else if (value !== null && typeof value === 'object') {
          out.push(value as XmlNode);
        }
      }
      collect(value, tag, out);
    }
  }
  return out;
}

function findFirst(node: unknown, tag: string): XmlNode | null {
  const found = collect(node, tag);
  return found.length > 0 ? found[0] : null;
}

function attr(node: XmlNode | null, name: string): string | null {
  if (!node) return null;
  const v = node[name];
  if (v === undefined || v === null) return null;
  return String(v);
}

function fnum(v: string | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Text content of a simple child element like <Status>Success</Status>. */
function childText(doc: XmlNode, tag: string): string {
  const found: string[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node !== null && typeof node === 'object') {
      for (const [key, value] of Object.entries(node as XmlNode)) {
        if (key === tag && (typeof value === 'string' || typeof value === 'number')) {
          found.push(String(value));
        } else {
          walk(value);
        }
      }
    }
  };
  walk(doc);
  return found.length > 0 ? found[0].trim() : '';
}

/** Raise FlexError with a friendly hint if the response is an error doc. */
function checkError(doc: XmlNode): void {
  const status = childText(doc, 'Status');
  if (status && status.toLowerCase() !== 'success') {
    const code = childText(doc, 'ErrorCode');
    const msg = childText(doc, 'ErrorMessage') || 'Unknown Flex error';
    const hint = ERROR_HINTS[code] ?? '';
    throw new FlexError(`IBKR error ${code}: ${msg}${hint ? ` — ${hint}` : ''}`, code);
  }
}

/**
 * Parse the SendRequest response. Returns the ReferenceCode used to poll
 * GetStatement. Throws FlexError (with .credentialsInvalid) on error docs.
 */
export function parseSendRequestResponse(xmlText: string): string {
  const doc = parseXml(xmlText);
  checkError(doc);
  const ref = childText(doc, 'ReferenceCode');
  if (!ref) throw new FlexError('IBKR did not return a reference code.');
  return ref;
}

/**
 * Parse Open Positions / Cash Report / NAV out of a Flex XML statement.
 * Mirrors pipeline/ibkr_api.py parse_flex_positions().
 */
export function parseFlexPositions(xmlText: string): FlexPortfolio {
  const doc = parseXml(xmlText);
  // Defensive: an error doc can slip through if callers skip fetch
  if (!collect(doc, 'FlexStatement').length) checkError(doc);

  const positions: FlexPosition[] = [];
  for (const el of collect(doc, 'OpenPosition')) {
    // Skip lot-level rows when the query includes lot detail
    const level = (attr(el, 'levelOfDetail') ?? 'SUMMARY').toUpperCase();
    if (level === 'LOT') continue;
    const symbol = (attr(el, 'symbol') ?? '').trim();
    if (!symbol) continue;

    const shares = fnum(attr(el, 'position'));
    const mark = fnum(attr(el, 'markPrice'));
    let value = fnum(attr(el, 'positionValue'));
    if (value === null && shares !== null && mark !== null) {
      value = shares * mark;
    }
    positions.push({
      ticker: symbol,
      lastPrice: mark,
      dailyChange: null,
      shares,
      currentValue: value,
      unrealizedPnl: fnum(attr(el, 'fifoPnlUnrealized')),
      avgCost: fnum(attr(el, 'costBasisPrice')),
      pctOfPortfolio: fnum(attr(el, 'percentOfNAV')),
      currency: attr(el, 'currency'),
      assetClass: attr(el, 'assetCategory'),
    });
  }

  let cash = 0;
  for (const el of collect(doc, 'CashReportCurrency')) {
    if ((attr(el, 'currency') ?? '').toUpperCase() === 'BASE_SUMMARY') {
      cash = fnum(attr(el, 'endingCash')) ?? 0;
      break;
    }
  }

  let total: number | null = null;
  let asOf: string | null = null;
  const navRows = collect(doc, 'EquitySummaryByReportDateInBase');
  if (navRows.length > 0) {
    const last = navRows[navRows.length - 1];
    total = fnum(attr(last, 'total'));
    asOf = attr(last, 'reportDate');
  }

  const stmt = findFirst(doc, 'FlexStatement');
  if (stmt) {
    asOf = asOf ?? attr(stmt, 'toDate') ?? attr(stmt, 'whenGenerated');
  }

  let currency = 'USD';
  const acct = findFirst(doc, 'AccountInformation');
  const acctCurrency = attr(acct, 'currency');
  if (acctCurrency) currency = acctCurrency;

  if (total === null) {
    total = positions.reduce((sum, p) => sum + (p.currentValue ?? 0), 0) + cash;
  }

  return { positions, totalValue: total, currency, cash, asOf };
}

// ---------------------------------------------------------------------------
// Network flow
// ---------------------------------------------------------------------------

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function flexGet(url: string, params: Record<string, string>): Promise<string> {
  const qs = new URLSearchParams(params).toString();
  let res: Response;
  try {
    res = await fetch(`${url}?${qs}`, { headers: HEADERS });
  } catch (e) {
    throw new FlexError(`Could not reach IBKR Flex Web Service: ${String(e)}`);
  }
  if (res.status !== 200) {
    throw new FlexError(`IBKR Flex Web Service returned HTTP ${res.status}.`);
  }
  return res.text();
}

export interface FetchStatementOptions {
  /** Give up polling after this long (statement generation takes ~5–30 s). */
  maxWaitMs?: number;
  onProgress?: (message: string) => void;
}

/**
 * Two-step Flex flow: SendRequest -> poll GetStatement.
 * Returns the raw Flex XML statement text.
 */
export async function fetchFlexStatement(
  token: string,
  queryId: string,
  { maxWaitMs = 90_000, onProgress }: FetchStatementOptions = {},
): Promise<string> {
  const t = (token ?? '').trim();
  const q = (queryId ?? '').trim();
  if (!t || !q) throw new FlexError('Missing Flex token or Query ID.');

  onProgress?.('Requesting statement from IBKR...');
  const sendText = await flexGet(`${FLEX_BASE}/SendRequest`, { t, q, v: '3' });
  const referenceCode = parseSendRequestResponse(sendText);

  // Statement generation takes ~5-30s; poll with backoff
  const deadline = Date.now() + maxWaitMs;
  let delay = 5_000;
  for (;;) {
    onProgress?.('Waiting for IBKR to generate the statement...');
    await sleep(delay);
    const text = await flexGet(`${FLEX_BASE}/GetStatement`, {
      t,
      q: referenceCode,
      v: '3',
    });
    const stripped = text.trimStart();
    if (stripped.startsWith('<FlexQueryResponse') || text.includes('<FlexStatements')) {
      return text;
    }
    // Error / still-generating doc
    const doc = parseXml(text);
    const code = childText(doc, 'ErrorCode');
    if (code === '1019' && Date.now() < deadline) {
      delay = Math.min(delay + 5_000, 15_000);
      continue; // still generating
    }
    checkError(doc);
    throw new FlexError('Statement was not ready in time — try again.');
  }
}

/** Full sync: fetch + parse. Returns the normalized portfolio. */
export async function syncPortfolio(
  token: string,
  queryId: string,
  onProgress?: (message: string) => void,
): Promise<FlexPortfolio> {
  const xmlText = await fetchFlexStatement(token, queryId, { onProgress });
  onProgress?.('Parsing statement...');
  return parseFlexPositions(xmlText);
}
