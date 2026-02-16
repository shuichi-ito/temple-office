// 徴収管理 Service 層テスト
import { describe, it, expect } from 'vitest';
import {
  canViewOffering,
  canEditOffering,
  canManageOfferingType,
} from './offering.service';

describe('offering.service 権限チェック', () => {
  describe('canViewOffering', () => {
    it('全ロールで閲覧可能', () => {
      expect(canViewOffering('owner')).toBe(true);
      expect(canViewOffering('manager')).toBe(true);
      expect(canViewOffering('staff')).toBe(true);
      expect(canViewOffering('viewer')).toBe(true);
    });

    it('不明なロールは閲覧不可', () => {
      expect(canViewOffering('unknown')).toBe(false);
      expect(canViewOffering('')).toBe(false);
    });
  });

  describe('canEditOffering', () => {
    it('owner/manager/staff は編集可能', () => {
      expect(canEditOffering('owner')).toBe(true);
      expect(canEditOffering('manager')).toBe(true);
      expect(canEditOffering('staff')).toBe(true);
    });

    it('viewer は編集不可', () => {
      expect(canEditOffering('viewer')).toBe(false);
    });

    it('不明なロールは編集不可', () => {
      expect(canEditOffering('unknown')).toBe(false);
    });
  });

  describe('canManageOfferingType', () => {
    it('owner/manager のみ種別管理可能', () => {
      expect(canManageOfferingType('owner')).toBe(true);
      expect(canManageOfferingType('manager')).toBe(true);
    });

    it('staff/viewer は種別管理不可', () => {
      expect(canManageOfferingType('staff')).toBe(false);
      expect(canManageOfferingType('viewer')).toBe(false);
    });
  });
});
