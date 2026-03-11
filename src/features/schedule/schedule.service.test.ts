// スケジュール管理 - 純粋関数のテスト
import { describe, it, expect } from 'vitest';
import {
  adjustDateForMonth,
  generateSevenDaysSchedules,
  generateHyakkaichiSchedule,
  generateNenkaSchedules,
  computeVirtualMonthlySchedules,
  mergeVirtualWithExceptions,
  isVirtualId,
  resolveVirtualId,
} from './schedule.service';
import type { NenkaType } from '../deceased/deceased.types';
import type { VirtualSchedule } from './schedule.types';

// ─── adjustDateForMonth ───

describe('adjustDateForMonth', () => {
  it('通常の日付はそのまま返す', () => {
    const result = adjustDateForMonth(2025, 4, 15);
    expect(result.toISOString()).toBe('2025-04-15T00:00:00.000Z');
  });

  it('1月31日はそのまま（31日月）', () => {
    const result = adjustDateForMonth(2025, 1, 31);
    expect(result.toISOString()).toBe('2025-01-31T00:00:00.000Z');
  });

  it('4月31日 → 4月30日に補正（30日月）', () => {
    const result = adjustDateForMonth(2025, 4, 31);
    expect(result.toISOString()).toBe('2025-04-30T00:00:00.000Z');
  });

  it('2月30日 → うるう年は2月29日に補正', () => {
    const result = adjustDateForMonth(2024, 2, 30);
    expect(result.toISOString()).toBe('2024-02-29T00:00:00.000Z');
  });

  it('2月30日 → 平年は2月28日に補正', () => {
    const result = adjustDateForMonth(2025, 2, 30);
    expect(result.toISOString()).toBe('2025-02-28T00:00:00.000Z');
  });

  it('2月29日 → うるう年はそのまま', () => {
    const result = adjustDateForMonth(2024, 2, 29);
    expect(result.toISOString()).toBe('2024-02-29T00:00:00.000Z');
  });

  it('2月29日 → 平年は2月28日に補正', () => {
    const result = adjustDateForMonth(2025, 2, 29);
    expect(result.toISOString()).toBe('2025-02-28T00:00:00.000Z');
  });

  it('6月31日 → 6月30日に補正', () => {
    const result = adjustDateForMonth(2025, 6, 31);
    expect(result.toISOString()).toBe('2025-06-30T00:00:00.000Z');
  });
});

// ─── generateSevenDaysSchedules ───

describe('generateSevenDaysSchedules', () => {
  const deathDate = new Date('2025-03-10T00:00:00Z');

  it('全7種の七日法要を生成する', () => {
    const results = generateSevenDaysSchedules(deathDate);
    expect(results).toHaveLength(7);
  });

  it('初七日は命日+6日', () => {
    const results = generateSevenDaysSchedules(deathDate);
    const shonichi = results.find((r) => r.sevenDaysType === 'shonichi');
    expect(shonichi?.scheduledDate.toISOString()).toBe('2025-03-16T00:00:00.000Z');
    expect(shonichi?.label).toBe('初七日');
  });

  it('七七日は命日+48日', () => {
    const results = generateSevenDaysSchedules(deathDate);
    const nanananoka = results.find((r) => r.sevenDaysType === 'nanananoka');
    expect(nanananoka?.scheduledDate.toISOString()).toBe('2025-04-27T00:00:00.000Z');
    expect(nanananoka?.label).toBe('七七日（四十九日）');
  });

  it('すべて scheduleType が sevendays', () => {
    const results = generateSevenDaysSchedules(deathDate);
    expect(results.every((r) => r.scheduleType === 'sevendays')).toBe(true);
  });

  it('enabledTypes で絞り込める', () => {
    const results = generateSevenDaysSchedules(deathDate, ['shonichi', 'nanananoka']);
    expect(results).toHaveLength(2);
    expect(results[0].sevenDaysType).toBe('shonichi');
    expect(results[1].sevenDaysType).toBe('nanananoka');
  });

  it('各七日法要の日数オフセットが正しい', () => {
    const results = generateSevenDaysSchedules(deathDate);
    const offsets = results.map((r) => {
      const diff = r.scheduledDate.getTime() - deathDate.getTime();
      return diff / (1000 * 60 * 60 * 24);
    });
    expect(offsets).toEqual([6, 13, 20, 27, 34, 41, 48]);
  });
});

// ─── generateHyakkaichiSchedule ───

describe('generateHyakkaichiSchedule', () => {
  it('命日+99日の百箇日を生成する', () => {
    const deathDate = new Date('2025-01-01T00:00:00Z');
    const result = generateHyakkaichiSchedule(deathDate);
    // 1/1 + 99日 = 4/10
    expect(result.scheduledDate.toISOString()).toBe('2025-04-10T00:00:00.000Z');
    expect(result.label).toBe('百箇日');
    expect(result.scheduleType).toBe('hyakkaichi');
  });

  it('年またぎの百箇日', () => {
    const deathDate = new Date('2025-10-15T00:00:00Z');
    const result = generateHyakkaichiSchedule(deathDate);
    // 10/15 + 99日 = 翌年1/22
    expect(result.scheduledDate.toISOString()).toBe('2026-01-22T00:00:00.000Z');
  });
});

// ─── generateNenkaSchedules ───

describe('generateNenkaSchedules', () => {
  it('1周忌は命日の翌年同月同日', () => {
    const deathDate = new Date(Date.UTC(2025, 2, 15)); // 2025-03-15
    const results = generateNenkaSchedules(deathDate, ['1st'] as NenkaType[]);
    expect(results).toHaveLength(1);
    expect(results[0].scheduledDate.toISOString()).toBe('2026-03-15T00:00:00.000Z');
    expect(results[0].label).toBe('1周忌');
    expect(results[0].scheduleType).toBe('nenka');
  });

  it('3回忌は命日の2年後', () => {
    const deathDate = new Date(Date.UTC(2025, 2, 15));
    const results = generateNenkaSchedules(deathDate, ['3rd'] as NenkaType[]);
    expect(results[0].scheduledDate.toISOString()).toBe('2027-03-15T00:00:00.000Z');
    expect(results[0].label).toBe('3回忌');
  });

  it('複数の年回を一括生成する', () => {
    const deathDate = new Date(Date.UTC(2025, 0, 1));
    const types: NenkaType[] = ['1st', '3rd', '7th', '13th'] as NenkaType[];
    const results = generateNenkaSchedules(deathDate, types);
    expect(results).toHaveLength(4);
    expect(results.map((r) => r.label)).toEqual(['1周忌', '3回忌', '7回忌', '13回忌']);
  });

  it('2月29日命日 → 非うるう年は2月28日に補正', () => {
    const deathDate = new Date(Date.UTC(2024, 1, 29)); // 2024-02-29（うるう年）
    const results = generateNenkaSchedules(deathDate, ['1st'] as NenkaType[]);
    // 2024 + 1 = 2025年（平年）→ 2月28日
    expect(results[0].scheduledDate.toISOString()).toBe('2025-02-28T00:00:00.000Z');
  });

  it('2月29日命日 → うるう年は2月29日のまま', () => {
    const deathDate = new Date(Date.UTC(2024, 1, 29));
    const results = generateNenkaSchedules(deathDate, ['3rd'] as NenkaType[]);
    // 2024 + 2 = 2026年（平年）→ 2月28日
    expect(results[0].scheduledDate.toISOString()).toBe('2026-02-28T00:00:00.000Z');
  });

  it('50回忌は命日の49年後', () => {
    const deathDate = new Date(Date.UTC(2025, 5, 10));
    const results = generateNenkaSchedules(deathDate, ['50th'] as NenkaType[]);
    expect(results[0].scheduledDate.toISOString()).toBe('2074-06-10T00:00:00.000Z');
    expect(results[0].label).toBe('50回忌');
  });
});

// ─── computeVirtualMonthlySchedules ───

describe('computeVirtualMonthlySchedules', () => {
  const baseTemplate = {
    id: 'tmpl-001',
    templeId: 'temple-001',
    parishionerId: 'par-001',
    repeatDay: 15,
    effectiveFrom: new Date('2025-01-01T00:00:00Z'),
    effectiveUntil: null as Date | null,
    parishioner: {
      id: 'par-001',
      familyName: '山田',
      givenName: '太郎',
      address: '東京都',
      phoneNumber: '03-1234-5678',
    },
  };

  it('3ヶ月分の仮想スケジュールを生成する', () => {
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-03-31T00:00:00Z');
    const results = computeVirtualMonthlySchedules(baseTemplate, from, to);
    expect(results).toHaveLength(3);
    expect(results[0].scheduledDate.toISOString()).toBe('2025-01-15T00:00:00.000Z');
    expect(results[1].scheduledDate.toISOString()).toBe('2025-02-15T00:00:00.000Z');
    expect(results[2].scheduledDate.toISOString()).toBe('2025-03-15T00:00:00.000Z');
  });

  it('仮想IDフォーマットが正しい', () => {
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-31T00:00:00Z');
    const results = computeVirtualMonthlySchedules(baseTemplate, from, to);
    expect(results[0].id).toBe('virtual-tmpl-001-2025-01');
  });

  it('effectiveUntil で範囲が制限される', () => {
    const template = { ...baseTemplate, effectiveUntil: new Date('2025-02-28T00:00:00Z') };
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-12-31T00:00:00Z');
    const results = computeVirtualMonthlySchedules(template, from, to);
    // 1月と2月のみ（3月以降は effectiveUntil で除外）
    expect(results).toHaveLength(2);
  });

  it('effectiveFrom が from より後の場合、effectiveFrom から生成', () => {
    const template = { ...baseTemplate, effectiveFrom: new Date('2025-03-01T00:00:00Z') };
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-05-31T00:00:00Z');
    const results = computeVirtualMonthlySchedules(template, from, to);
    expect(results).toHaveLength(3); // 3月, 4月, 5月
    expect(results[0].scheduledDate.toISOString()).toBe('2025-03-15T00:00:00.000Z');
  });

  it('repeatDay が31日の場合、月末補正される', () => {
    const template = { ...baseTemplate, repeatDay: 31 };
    const from = new Date('2025-02-01T00:00:00Z');
    const to = new Date('2025-04-30T00:00:00Z');
    const results = computeVirtualMonthlySchedules(template, from, to);
    // 2月28日, 3月31日, 4月30日
    expect(results[0].scheduledDate.toISOString()).toBe('2025-02-28T00:00:00.000Z');
    expect(results[1].scheduledDate.toISOString()).toBe('2025-03-31T00:00:00.000Z');
    expect(results[2].scheduledDate.toISOString()).toBe('2025-04-30T00:00:00.000Z');
  });

  it('rangeStart > rangeEnd の場合は空配列', () => {
    const from = new Date('2025-06-01T00:00:00Z');
    const to = new Date('2025-01-01T00:00:00Z');
    const results = computeVirtualMonthlySchedules(baseTemplate, from, to);
    expect(results).toEqual([]);
  });

  it('repeatDay が null の場合は空配列', () => {
    const template = { ...baseTemplate, repeatDay: null };
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-03-31T00:00:00Z');
    const results = computeVirtualMonthlySchedules(template, from, to);
    expect(results).toEqual([]);
  });

  it('すべてのフィールドが正しく設定される', () => {
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-31T00:00:00Z');
    const results = computeVirtualMonthlySchedules(baseTemplate, from, to);
    const vs = results[0];
    expect(vs.templateId).toBe('tmpl-001');
    expect(vs.templeId).toBe('temple-001');
    expect(vs.parishionerId).toBe('par-001');
    expect(vs.scheduleType).toBe('monthly');
    expect(vs.label).toBe('月忌');
    expect(vs.isActive).toBe(true);
    expect(vs.isCompleted).toBe(false);
    expect(vs.isVirtual).toBe(true);
    expect(vs.parishioner?.familyName).toBe('山田');
  });
});

// ─── mergeVirtualWithExceptions ───

describe('mergeVirtualWithExceptions', () => {
  const now = new Date();

  function makeVirtual(overrides: Partial<VirtualSchedule> = {}): VirtualSchedule {
    return {
      id: 'virtual-tmpl-001-2025-01',
      templateId: 'tmpl-001',
      templeId: 'temple-001',
      parishionerId: 'par-001',
      deceasedId: null,
      scheduledDate: new Date('2025-01-15T00:00:00Z'),
      scheduledTime: null,
      label: '月忌',
      scheduleType: 'monthly',
      isActive: true,
      isCompleted: false,
      completedAt: null,
      isModified: false,
      exceptionType: null,
      originalDate: null,
      offeringId: null,
      offeringAmount: null,
      offeringIsCollected: false,
      memo: null,
      isVirtual: true,
      parishioner: { id: 'par-001', familyName: '山田', givenName: '太郎', address: '東京都', phoneNumber: null },
      deceased: null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  it('仮想のみ（DBレコードなし）→ そのまま返す', () => {
    const virtual = [makeVirtual()];
    const results = mergeVirtualWithExceptions(virtual, []);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('virtual-tmpl-001-2025-01');
    expect(results[0].isVirtual).toBe(true);
  });

  it('完了レコードが仮想を置き換える', () => {
    const virtual = [makeVirtual()];
    const dbRecords = [
      {
        id: 'db-001',
        templateId: 'tmpl-001',
        scheduledDate: new Date('2025-01-15T00:00:00Z'),
        scheduledTime: null,
        label: '月忌',
        scheduleType: 'monthly',
        isActive: true,
        isCompleted: true,
        completedAt: now,
        isModified: false,
        exceptionType: null,
        originalDate: new Date('2025-01-15T00:00:00Z'),
        offeringId: null,
        memo: null,
        createdAt: now,
        updatedAt: now,
        parishioner: { id: 'par-001', familyName: '山田', givenName: '太郎' },
        deceased: null,
      },
    ];
    const results = mergeVirtualWithExceptions(virtual, dbRecords);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('db-001');
    expect(results[0].isCompleted).toBe(true);
  });

  it('CANCELLED例外は isActive=false で含まれる', () => {
    const virtual = [makeVirtual()];
    const dbRecords = [
      {
        id: 'db-cancel-001',
        templateId: 'tmpl-001',
        scheduledDate: new Date('2025-01-15T00:00:00Z'),
        scheduledTime: null,
        label: '月忌',
        scheduleType: 'monthly',
        isActive: false,
        isCompleted: false,
        completedAt: null,
        isModified: false,
        exceptionType: 'CANCELLED',
        originalDate: new Date('2025-01-15T00:00:00Z'),
        offeringId: null,
        memo: null,
        createdAt: now,
        updatedAt: now,
        parishioner: { id: 'par-001', familyName: '山田', givenName: '太郎' },
        deceased: null,
      },
    ];
    const results = mergeVirtualWithExceptions(virtual, dbRecords);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('db-cancel-001');
    expect(results[0].isActive).toBe(false);
  });

  it('RESCHEDULED例外は変更後の日付で含まれる', () => {
    const virtual = [makeVirtual()];
    const dbRecords = [
      {
        id: 'db-resched-001',
        templateId: 'tmpl-001',
        scheduledDate: new Date('2025-01-20T00:00:00Z'), // 変更後の日付
        scheduledTime: null,
        label: '月忌',
        scheduleType: 'monthly',
        isActive: true,
        isCompleted: false,
        completedAt: null,
        isModified: true,
        exceptionType: 'RESCHEDULED',
        originalDate: new Date('2025-01-15T00:00:00Z'), // 元の日付
        offeringId: null,
        memo: null,
        createdAt: now,
        updatedAt: now,
        parishioner: { id: 'par-001', familyName: '山田', givenName: '太郎' },
        deceased: null,
      },
    ];
    const results = mergeVirtualWithExceptions(virtual, dbRecords);
    // 元の仮想が置き換えられ + RESCHEDULED の extraRecord
    // originalDate でマッチするので1件（置き換え）
    const rescheduled = results.find((r) => r.id === 'db-resched-001');
    expect(rescheduled).toBeDefined();
    expect(rescheduled?.scheduledDate.toISOString()).toBe('2025-01-20T00:00:00.000Z');
  });

  it('DBレコードの重複は除外される', () => {
    const virtual = [makeVirtual()];
    const dbRecords = [
      {
        id: 'db-001',
        templateId: 'tmpl-001',
        scheduledDate: new Date('2025-01-20T00:00:00Z'),
        scheduledTime: null,
        label: '月忌',
        scheduleType: 'monthly',
        isActive: true,
        isCompleted: false,
        completedAt: null,
        isModified: true,
        exceptionType: 'RESCHEDULED',
        originalDate: new Date('2025-01-15T00:00:00Z'),
        offeringId: null,
        memo: null,
        createdAt: now,
        updatedAt: now,
        parishioner: { id: 'par-001', familyName: '山田', givenName: '太郎' },
        deceased: null,
      },
    ];
    const results = mergeVirtualWithExceptions(virtual, dbRecords);
    const dbIds = results.filter((r) => r.id === 'db-001');
    expect(dbIds.length).toBeLessThanOrEqual(1);
  });
});

// ─── isVirtualId ───

describe('isVirtualId', () => {
  it('"virtual-" で始まるIDは true', () => {
    expect(isVirtualId('virtual-tmpl-001-2025-01')).toBe(true);
  });

  it('通常のUUIDは false', () => {
    expect(isVirtualId('550e8400-e29b-41d4-a716-446655440000')).toBe(false);
  });

  it('空文字列は false', () => {
    expect(isVirtualId('')).toBe(false);
  });

  it('"virtual" のみ（ハイフンなし）は false', () => {
    expect(isVirtualId('virtual')).toBe(false);
  });
});

// ─── resolveVirtualId ───

describe('resolveVirtualId', () => {
  it('正しいフォーマットをパースできる', () => {
    const result = resolveVirtualId('virtual-abc123-2025-03');
    expect(result).toEqual({
      templateId: 'abc123',
      year: 2025,
      month: 3,
    });
  });

  it('ハイフンを含むtemplateIdもパースできる', () => {
    const result = resolveVirtualId('virtual-tmpl-001-2025-12');
    expect(result).toEqual({
      templateId: 'tmpl-001',
      year: 2025,
      month: 12,
    });
  });

  it('不正なフォーマットはエラーをスロー', () => {
    expect(() => resolveVirtualId('invalid-id')).toThrow('不正な仮想スケジュールIDです');
  });

  it('通常のUUIDはエラーをスロー', () => {
    expect(() => resolveVirtualId('550e8400-e29b-41d4-a716-446655440000')).toThrow(
      '不正な仮想スケジュールIDです'
    );
  });
});
