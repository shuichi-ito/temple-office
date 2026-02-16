// 年度締め Service 層テスト
import { describe, it, expect } from 'vitest';
import { canCloseFiscalYear } from './fiscal-year.service';

describe('fiscal-year.service 権限チェック', () => {
  describe('canCloseFiscalYear', () => {
    it('manager のみ年度締め可能', () => {
      expect(canCloseFiscalYear('manager')).toBe(true);
    });

    it('staff は年度締め不可', () => {
      expect(canCloseFiscalYear('staff')).toBe(false);
    });

    it('viewer は年度締め不可', () => {
      expect(canCloseFiscalYear('viewer')).toBe(false);
    });
  });
});
