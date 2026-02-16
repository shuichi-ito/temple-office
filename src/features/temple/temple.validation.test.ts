// 寺院管理 バリデーションテスト
import { describe, it, expect } from 'vitest';
import { createTempleSchema } from './temple.validation';

describe('createTempleSchema', () => {
  const validData = {
    name: '法光寺',
    nameKana: 'ほうこうじ',
    type: 'temple' as const,
    fiscalYearStartMonth: 4,
  };

  it('有効なデータはパスする', () => {
    const result = createTempleSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('寺院名が空だとエラー', () => {
    const result = createTempleSchema.safeParse({
      ...validData,
      name: '',
    });
    expect(result.success).toBe(false);
  });

  it('ふりがなが空だとエラー', () => {
    const result = createTempleSchema.safeParse({
      ...validData,
      nameKana: '',
    });
    expect(result.success).toBe(false);
  });

  it('ふりがなにカタカナが含まれるとエラー', () => {
    const result = createTempleSchema.safeParse({
      ...validData,
      nameKana: 'ホウコウジ',
    });
    expect(result.success).toBe(false);
  });

  it('会計年度開始月が0だとエラー', () => {
    const result = createTempleSchema.safeParse({
      ...validData,
      fiscalYearStartMonth: 0,
    });
    expect(result.success).toBe(false);
  });

  it('会計年度開始月が13だとエラー', () => {
    const result = createTempleSchema.safeParse({
      ...validData,
      fiscalYearStartMonth: 13,
    });
    expect(result.success).toBe(false);
  });

  it('会計年度開始月 1〜12 はすべてOK', () => {
    for (let m = 1; m <= 12; m++) {
      const result = createTempleSchema.safeParse({
        ...validData,
        fiscalYearStartMonth: m,
      });
      expect(result.success).toBe(true);
    }
  });

  it('種別はtempleとpersonalのみ', () => {
    expect(createTempleSchema.safeParse({ ...validData, type: 'temple' }).success).toBe(true);
    expect(createTempleSchema.safeParse({ ...validData, type: 'personal' }).success).toBe(true);
    expect(createTempleSchema.safeParse({ ...validData, type: 'other' }).success).toBe(false);
  });

  it('任意フィールドは省略可能', () => {
    const result = createTempleSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('任意フィールドを含めてもOK', () => {
    const result = createTempleSchema.safeParse({
      ...validData,
      postalCode: '123-4567',
      address: '東京都渋谷区',
      phoneNumber: '03-1234-5678',
      memo: 'テストメモ',
    });
    expect(result.success).toBe(true);
  });
});
