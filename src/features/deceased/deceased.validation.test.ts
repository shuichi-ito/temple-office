// 故人管理 バリデーションテスト
import { describe, it, expect } from 'vitest';
import { createDeceasedSchema } from './deceased.validation';

describe('createDeceasedSchema', () => {
  const validData = {
    secularName: '山田太郎',
    secularNameKana: 'やまだたろう',
    buddhistName: '釈浄信',
    deathDate: '2024-01-15',
    gender: 'male' as const,
  };

  it('有効なデータはパスする', () => {
    const result = createDeceasedSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('俗名が空だとエラー', () => {
    const result = createDeceasedSchema.safeParse({
      ...validData,
      secularName: '',
    });
    expect(result.success).toBe(false);
  });

  it('法名が空だとエラー', () => {
    const result = createDeceasedSchema.safeParse({
      ...validData,
      buddhistName: '',
    });
    expect(result.success).toBe(false);
  });

  it('命日が空だとエラー', () => {
    const result = createDeceasedSchema.safeParse({
      ...validData,
      deathDate: '',
    });
    expect(result.success).toBe(false);
  });

  it('ふりがなにカタカナが含まれるとエラー', () => {
    const result = createDeceasedSchema.safeParse({
      ...validData,
      secularNameKana: 'ヤマダ',
    });
    expect(result.success).toBe(false);
  });

  it('ふりがなにひらがな＋スペースはOK', () => {
    const result = createDeceasedSchema.safeParse({
      ...validData,
      secularNameKana: 'やまだ たろう',
    });
    expect(result.success).toBe(true);
  });

  it('任意フィールド（墓情報等）は省略可能', () => {
    const result = createDeceasedSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('年回設定を含められる', () => {
    const result = createDeceasedSchema.safeParse({
      ...validData,
      nenka1st: true,
      nenka3rd: false,
      nenka7th: true,
    });
    expect(result.success).toBe(true);
  });

  it('性別にmale/female/other以外はエラー', () => {
    const result = createDeceasedSchema.safeParse({
      ...validData,
      gender: 'unknown',
    });
    expect(result.success).toBe(false);
  });
});
