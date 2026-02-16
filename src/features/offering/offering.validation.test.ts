// お布施管理 バリデーションテスト
import { describe, it, expect } from 'vitest';
import {
  createOfferingSchema,
  updateOfferingSchema,
  offeringStatsSchema,
  createOfferingTypeSchema,
} from './offering.validation';

describe('createOfferingSchema', () => {
  const validData = {
    parishionerId: '123e4567-e89b-12d3-a456-426614174000',
    offeringTypeId: '123e4567-e89b-12d3-a456-426614174001',
    offeringDate: '2025-04-01',
    isCollected: true,
    amount: 5000,
  };

  it('有効なデータはパスする', () => {
    const result = createOfferingSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('門徒ID未指定でエラー', () => {
    const result = createOfferingSchema.safeParse({
      ...validData,
      parishionerId: '',
    });
    expect(result.success).toBe(false);
  });

  it('受領済みで金額nullはエラー', () => {
    const result = createOfferingSchema.safeParse({
      ...validData,
      isCollected: true,
      amount: null,
    });
    expect(result.success).toBe(false);
  });

  it('未受領で金額nullはOK', () => {
    const result = createOfferingSchema.safeParse({
      ...validData,
      isCollected: false,
      amount: null,
    });
    expect(result.success).toBe(true);
  });

  it('金額がマイナスでエラー', () => {
    const result = createOfferingSchema.safeParse({
      ...validData,
      amount: -100,
    });
    expect(result.success).toBe(false);
  });
});

describe('updateOfferingSchema', () => {
  it('空オブジェクトはOK（全フィールド任意）', () => {
    const result = updateOfferingSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('部分更新がOK', () => {
    const result = updateOfferingSchema.safeParse({
      amount: 10000,
      memo: 'テスト',
    });
    expect(result.success).toBe(true);
  });
});

describe('offeringStatsSchema', () => {
  it('from/to 必須', () => {
    const result = offeringStatsSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('有効なfrom/toはOK', () => {
    const result = offeringStatsSchema.safeParse({
      from: '2025-04-01',
      to: '2025-12-31',
    });
    expect(result.success).toBe(true);
  });
});

describe('createOfferingTypeSchema', () => {
  it('有効なデータはOK', () => {
    const result = createOfferingTypeSchema.safeParse({
      name: '月参り',
      code: 'gessanpo',
      displayOrder: 1,
    });
    expect(result.success).toBe(true);
  });

  it('コードに大文字が含まれるとエラー', () => {
    const result = createOfferingTypeSchema.safeParse({
      name: 'テスト',
      code: 'Test',
      displayOrder: 1,
    });
    expect(result.success).toBe(false);
  });

  it('コードにハイフンが含まれるとエラー', () => {
    const result = createOfferingTypeSchema.safeParse({
      name: 'テスト',
      code: 'test-code',
      displayOrder: 1,
    });
    expect(result.success).toBe(false);
  });

  it('コードにアンダースコアはOK', () => {
    const result = createOfferingTypeSchema.safeParse({
      name: 'テスト',
      code: 'test_code',
      displayOrder: 1,
    });
    expect(result.success).toBe(true);
  });
});
