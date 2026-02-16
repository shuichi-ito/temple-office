// 会計年度計算のテスト（PRD 8.2.1）
import { describe, it, expect } from 'vitest';
import { getFiscalYear } from './fiscal-year';

describe('getFiscalYear', () => {
  describe('4月始まり（fiscalYearStartMonth = 4）', () => {
    const startMonth = 4;

    it('4月1日は当年の会計年度', () => {
      expect(getFiscalYear(new Date('2025-04-01'), startMonth)).toBe(2025);
    });

    it('3月31日は前年の会計年度', () => {
      expect(getFiscalYear(new Date('2025-03-31'), startMonth)).toBe(2024);
    });

    it('12月31日は当年の会計年度', () => {
      expect(getFiscalYear(new Date('2025-12-31'), startMonth)).toBe(2025);
    });

    it('1月1日は前年の会計年度', () => {
      expect(getFiscalYear(new Date('2025-01-01'), startMonth)).toBe(2024);
    });
  });

  describe('1月始まり（fiscalYearStartMonth = 1）', () => {
    const startMonth = 1;

    it('1月1日は当年', () => {
      expect(getFiscalYear(new Date('2025-01-01'), startMonth)).toBe(2025);
    });

    it('12月31日は当年', () => {
      expect(getFiscalYear(new Date('2025-12-31'), startMonth)).toBe(2025);
    });
  });

  describe('10月始まり（fiscalYearStartMonth = 10）', () => {
    const startMonth = 10;

    it('10月1日は当年の会計年度', () => {
      expect(getFiscalYear(new Date('2025-10-01'), startMonth)).toBe(2025);
    });

    it('9月30日は前年の会計年度', () => {
      expect(getFiscalYear(new Date('2025-09-30'), startMonth)).toBe(2024);
    });

    it('1月は前年の会計年度', () => {
      expect(getFiscalYear(new Date('2025-01-15'), startMonth)).toBe(2024);
    });
  });
});
