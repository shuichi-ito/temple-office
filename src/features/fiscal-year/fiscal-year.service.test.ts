// 年度締め Service 層テスト
import { describe, it, expect } from 'vitest';
import { canCloseFiscalYear } from './fiscal-year.service';

describe('fiscal-year.service 権限チェック', () => {
  describe('canCloseFiscalYear', () => {
    it('owner のみ年度締め可能', () => {
      expect(canCloseFiscalYear('owner')).toBe(true);
    });

    it('manager は年度締め不可', () => {
      expect(canCloseFiscalYear('manager')).toBe(false);
    });

    it('staff は年度締め不可', () => {
      expect(canCloseFiscalYear('staff')).toBe(false);
    });

    it('viewer は年度締め不可', () => {
      expect(canCloseFiscalYear('viewer')).toBe(false);
    });
  });
});
