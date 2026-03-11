// 日付ユーティリティのテスト
import { describe, it, expect } from 'vitest';
import {
  getJSTTodayStart,
  getJSTMonthStart,
  getJSTMonthEnd,
  formatDate,
  formatDateTime,
  toDateInputString,
} from './date-utils';

describe('getJSTTodayStart', () => {
  it('UTC 0時台（JST 9時台）→ JSTの同日 00:00:00', () => {
    // UTC 2025-03-15T00:30:00 = JST 2025-03-15T09:30:00
    const now = new Date('2025-03-15T00:30:00Z');
    const result = getJSTTodayStart(now);
    // JST 2025-03-15 00:00:00 = UTC 2025-03-14T15:00:00
    expect(result.toISOString()).toBe('2025-03-14T15:00:00.000Z');
  });

  it('UTC 14時台（JST 23時台）→ JSTの同日 00:00:00', () => {
    // UTC 2025-03-15T14:30:00 = JST 2025-03-15T23:30:00
    const now = new Date('2025-03-15T14:30:00Z');
    const result = getJSTTodayStart(now);
    // JST 2025-03-15 00:00:00 = UTC 2025-03-14T15:00:00
    expect(result.toISOString()).toBe('2025-03-14T15:00:00.000Z');
  });

  it('UTC 15時（JST 翌日0時）→ JSTの翌日 00:00:00', () => {
    // UTC 2025-03-15T15:00:00 = JST 2025-03-16T00:00:00
    const now = new Date('2025-03-15T15:00:00Z');
    const result = getJSTTodayStart(now);
    // JST 2025-03-16 00:00:00 = UTC 2025-03-15T15:00:00
    expect(result.toISOString()).toBe('2025-03-15T15:00:00.000Z');
  });

  it('年またぎ: UTC 2025-12-31T20:00:00 = JST 2026-01-01', () => {
    const now = new Date('2025-12-31T20:00:00Z');
    const result = getJSTTodayStart(now);
    // JST 2026-01-01 00:00:00 = UTC 2025-12-31T15:00:00
    expect(result.toISOString()).toBe('2025-12-31T15:00:00.000Z');
  });

  it('月またぎ: UTC 2025-01-31T16:00:00 = JST 2025-02-01', () => {
    const now = new Date('2025-01-31T16:00:00Z');
    const result = getJSTTodayStart(now);
    // JST 2025-02-01 00:00:00 = UTC 2025-01-31T15:00:00
    expect(result.toISOString()).toBe('2025-01-31T15:00:00.000Z');
  });
});

describe('getJSTMonthStart', () => {
  it('月中 → その月の1日 00:00:00 JST', () => {
    // UTC 2025-03-15T10:00:00 = JST 2025-03-15T19:00:00
    const now = new Date('2025-03-15T10:00:00Z');
    const result = getJSTMonthStart(now);
    // JST 2025-03-01 00:00:00 = UTC 2025-02-28T15:00:00
    expect(result.toISOString()).toBe('2025-02-28T15:00:00.000Z');
  });

  it('月末の境界: UTC 2025-03-31T15:00:00 = JST 2025-04-01 → 4月1日', () => {
    const now = new Date('2025-03-31T15:00:00Z');
    const result = getJSTMonthStart(now);
    // JST 2025-04-01 00:00:00 = UTC 2025-03-31T15:00:00
    expect(result.toISOString()).toBe('2025-03-31T15:00:00.000Z');
  });

  it('1月 → その年の1月1日', () => {
    const now = new Date('2025-01-20T05:00:00Z');
    const result = getJSTMonthStart(now);
    // JST 2025-01-01 00:00:00 = UTC 2024-12-31T15:00:00
    expect(result.toISOString()).toBe('2024-12-31T15:00:00.000Z');
  });
});

describe('getJSTMonthEnd', () => {
  it('3月（31日月）→ 3月31日 23:59:59.999 JST', () => {
    const now = new Date('2025-03-15T10:00:00Z');
    const result = getJSTMonthEnd(now);
    // JST 2025-03-31 23:59:59.999 = UTC 2025-03-31T14:59:59.999
    expect(result.toISOString()).toBe('2025-03-31T14:59:59.999Z');
  });

  it('4月（30日月）→ 4月30日 23:59:59.999 JST', () => {
    const now = new Date('2025-04-10T10:00:00Z');
    const result = getJSTMonthEnd(now);
    // JST 2025-04-30 23:59:59.999 = UTC 2025-04-30T14:59:59.999
    expect(result.toISOString()).toBe('2025-04-30T14:59:59.999Z');
  });

  it('2月（平年28日）→ 2月28日 23:59:59.999 JST', () => {
    const now = new Date('2025-02-10T10:00:00Z');
    const result = getJSTMonthEnd(now);
    expect(result.toISOString()).toBe('2025-02-28T14:59:59.999Z');
  });

  it('2月（うるう年29日）→ 2月29日 23:59:59.999 JST', () => {
    const now = new Date('2024-02-10T10:00:00Z');
    const result = getJSTMonthEnd(now);
    expect(result.toISOString()).toBe('2024-02-29T14:59:59.999Z');
  });

  it('12月 → 12月31日（年末）', () => {
    const now = new Date('2025-12-15T10:00:00Z');
    const result = getJSTMonthEnd(now);
    expect(result.toISOString()).toBe('2025-12-31T14:59:59.999Z');
  });

  it('月末境界: UTC 2025-03-31T15:00:00 = JST 4月1日 → 4月末を返す', () => {
    const now = new Date('2025-03-31T15:00:00Z');
    const result = getJSTMonthEnd(now);
    // JSTでは4月1日なので4月末を返す
    expect(result.toISOString()).toBe('2025-04-30T14:59:59.999Z');
  });
});

describe('formatDate', () => {
  it('Date オブジェクトをフォーマットする', () => {
    const date = new Date('2025-03-15T10:00:00Z');
    expect(formatDate(date)).toBe('2025/3/15');
  });

  it('ISO 文字列をフォーマットする', () => {
    expect(formatDate('2025-03-15T10:00:00Z')).toBe('2025/3/15');
  });

  it('JSTで日付が変わる境界（UTC 15時 = JST 翌日0時）', () => {
    // UTC 2025-03-15T15:00:00 = JST 2025-03-16T00:00:00
    expect(formatDate(new Date('2025-03-15T15:00:00Z'))).toBe('2025/3/16');
  });
});

describe('formatDateTime', () => {
  it('日時をフォーマットする', () => {
    const date = new Date('2025-03-15T01:30:45Z');
    // JST: 2025/3/15 10:30:45
    expect(formatDateTime(date)).toBe('2025/3/15 10:30:45');
  });
});

describe('toDateInputString', () => {
  it('yyyy-MM-dd 形式で返す', () => {
    const date = new Date('2025-03-15T10:00:00Z');
    expect(toDateInputString(date)).toBe('2025-03-15');
  });

  it('JSTで日付が変わる境界', () => {
    // UTC 2025-03-15T15:00:00 = JST 2025-03-16
    expect(toDateInputString(new Date('2025-03-15T15:00:00Z'))).toBe('2025-03-16');
  });

  it('1桁月・日はゼロ埋め', () => {
    const date = new Date('2025-01-05T10:00:00Z');
    expect(toDateInputString(date)).toBe('2025-01-05');
  });
});
