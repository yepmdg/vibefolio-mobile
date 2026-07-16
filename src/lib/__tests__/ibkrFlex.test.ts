import { describe, expect, it } from '@jest/globals';
import {
  FlexError,
  parseFlexPositions,
  parseSendRequestResponse,
} from '../ibkrFlex';

/** Realistic Flex Activity statement (Open Positions + Cash Report + NAV). */
const STATEMENT_XML = `<?xml version="1.0" encoding="UTF-8"?>
<FlexQueryResponse queryName="vibefolio" type="AF">
  <FlexStatements count="1">
    <FlexStatement accountId="U1234567" fromDate="20260714" toDate="20260714" period="LastBusinessDay" whenGenerated="20260715;043012">
      <AccountInformation accountId="U1234567" currency="USD" name="Test Account" />
      <EquitySummaryInBase>
        <EquitySummaryByReportDateInBase accountId="U1234567" reportDate="20260713" total="52340.11" cash="1200.00" stock="51140.11" />
        <EquitySummaryByReportDateInBase accountId="U1234567" reportDate="20260714" total="52810.55" cash="1180.25" stock="51630.30" />
      </EquitySummaryInBase>
      <OpenPositions>
        <OpenPosition accountId="U1234567" currency="USD" assetCategory="STK" symbol="AAPL" description="APPLE INC" position="40" markPrice="212.50" positionValue="8500" fifoPnlUnrealized="1240.35" costBasisPrice="181.49" percentOfNAV="16.10" levelOfDetail="SUMMARY" side="Long" />
        <OpenPosition accountId="U1234567" currency="USD" assetCategory="STK" symbol="NVDA" description="NVIDIA CORP" position="55" markPrice="176.20" positionValue="9691" fifoPnlUnrealized="-320.10" costBasisPrice="182.02" percentOfNAV="18.35" levelOfDetail="SUMMARY" side="Long" />
        <OpenPosition accountId="U1234567" currency="USD" assetCategory="STK" symbol="NVDA" description="NVIDIA CORP" position="30" markPrice="176.20" positionValue="5286" levelOfDetail="LOT" side="Long" />
        <OpenPosition accountId="U1234567" currency="USD" assetCategory="STK" symbol="" position="10" markPrice="1.00" levelOfDetail="SUMMARY" />
        <OpenPosition accountId="U1234567" currency="USD" assetCategory="STK" symbol="MSFT" description="MICROSOFT CORP" position="10" markPrice="500.00" fifoPnlUnrealized="410.00" costBasisPrice="459.00" levelOfDetail="SUMMARY" side="Long" />
      </OpenPositions>
      <CashReport>
        <CashReportCurrency currency="BASE_SUMMARY" endingCash="1180.25" endingSettledCash="1180.25" />
        <CashReportCurrency currency="USD" endingCash="1180.25" endingSettledCash="1180.25" />
      </CashReport>
    </FlexStatement>
  </FlexStatements>
</FlexQueryResponse>`;

/** A minimal statement: single position, no NAV / cash sections. */
const MINIMAL_XML = `<FlexQueryResponse queryName="minimal" type="AF">
  <FlexStatements count="1">
    <FlexStatement accountId="U7654321" fromDate="20260710" toDate="20260710" period="LastBusinessDay" whenGenerated="20260711;050000">
      <OpenPositions>
        <OpenPosition currency="EUR" assetCategory="STK" symbol="ASML" position="3" markPrice="700.00" levelOfDetail="SUMMARY" />
      </OpenPositions>
    </FlexStatement>
  </FlexStatements>
</FlexQueryResponse>`;

const SEND_REQUEST_OK = `<FlexStatementResponse timestamp="15 July, 2026 04:30 AM EDT">
  <Status>Success</Status>
  <ReferenceCode>9876543210</ReferenceCode>
  <Url>https://ndcdyn.interactivebrokers.com/AccountManagement/FlexWebService/GetStatement</Url>
</FlexStatementResponse>`;

const SEND_REQUEST_EXPIRED = `<FlexStatementResponse timestamp="15 July, 2026 04:30 AM EDT">
  <Status>Fail</Status>
  <ErrorCode>1012</ErrorCode>
  <ErrorMessage>Token has expired.</ErrorMessage>
</FlexStatementResponse>`;

const SEND_REQUEST_RATE_LIMITED = `<FlexStatementResponse timestamp="15 July, 2026 04:31 AM EDT">
  <Status>Warn</Status>
  <ErrorCode>1005</ErrorCode>
  <ErrorMessage>Too many requests.</ErrorMessage>
</FlexStatementResponse>`;

describe('parseSendRequestResponse', () => {
  it('returns the reference code on success', () => {
    expect(parseSendRequestResponse(SEND_REQUEST_OK)).toBe('9876543210');
  });

  it('throws FlexError with credentialsInvalid for expired tokens (1012)', () => {
    expect.assertions(4);
    try {
      parseSendRequestResponse(SEND_REQUEST_EXPIRED);
    } catch (e) {
      const err = e as FlexError;
      expect(err).toBeInstanceOf(FlexError);
      expect(err.code).toBe('1012');
      expect(err.credentialsInvalid).toBe(true);
      expect(err.message).toContain('generate a new one');
    }
  });

  it('throws FlexError without credentialsInvalid for rate limiting (1005)', () => {
    expect.assertions(2);
    try {
      parseSendRequestResponse(SEND_REQUEST_RATE_LIMITED);
    } catch (e) {
      const err = e as FlexError;
      expect(err.code).toBe('1005');
      expect(err.credentialsInvalid).toBe(false);
    }
  });

  it('flags 1003 / 1015 / 1020 as credential problems', () => {
    for (const code of ['1003', '1015', '1020']) {
      const xml = SEND_REQUEST_EXPIRED.replace('1012', code);
      try {
        parseSendRequestResponse(xml);
        throw new Error('should have thrown');
      } catch (e) {
        expect((e as FlexError).credentialsInvalid).toBe(true);
      }
    }
  });

  it('throws on unreadable XML', () => {
    expect(() => parseSendRequestResponse('<broken')).toThrow(FlexError);
  });
});

describe('parseFlexPositions', () => {
  it('parses summary positions and skips LOT rows and empty symbols', () => {
    const pf = parseFlexPositions(STATEMENT_XML);
    expect(pf.positions.map((p) => p.ticker)).toEqual(['AAPL', 'NVDA', 'MSFT']);
  });

  it('maps position attributes to the normalized shape', () => {
    const pf = parseFlexPositions(STATEMENT_XML);
    const aapl = pf.positions[0];
    expect(aapl).toEqual({
      ticker: 'AAPL',
      lastPrice: 212.5,
      dailyChange: null,
      shares: 40,
      currentValue: 8500,
      unrealizedPnl: 1240.35,
      avgCost: 181.49,
      pctOfPortfolio: 16.1,
      currency: 'USD',
      assetClass: 'STK',
    });
  });

  it('computes positionValue from shares * markPrice when missing', () => {
    const pf = parseFlexPositions(STATEMENT_XML);
    const msft = pf.positions.find((p) => p.ticker === 'MSFT');
    expect(msft?.currentValue).toBe(5000);
  });

  it('takes total and asOf from the LAST NAV row', () => {
    const pf = parseFlexPositions(STATEMENT_XML);
    expect(pf.totalValue).toBe(52810.55);
    expect(pf.asOf).toBe('20260714');
  });

  it('reads BASE_SUMMARY ending cash and account currency', () => {
    const pf = parseFlexPositions(STATEMENT_XML);
    expect(pf.cash).toBe(1180.25);
    expect(pf.currency).toBe('USD');
  });

  it('handles single-position statements without NAV: sums values + cash, asOf from statement', () => {
    const pf = parseFlexPositions(MINIMAL_XML);
    expect(pf.positions).toHaveLength(1);
    expect(pf.positions[0].ticker).toBe('ASML');
    expect(pf.positions[0].currentValue).toBe(2100); // 3 * 700 computed
    expect(pf.totalValue).toBe(2100); // no NAV row -> sum + cash(0)
    expect(pf.asOf).toBe('20260710'); // FlexStatement toDate fallback
    expect(pf.currency).toBe('USD'); // default when no AccountInformation
  });

  it('throws a friendly FlexError when given an error document', () => {
    expect(() => parseFlexPositions(SEND_REQUEST_EXPIRED)).toThrow(/1012/);
  });
});
