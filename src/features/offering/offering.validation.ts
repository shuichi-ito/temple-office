// お布施管理 - Zodバリデーション
import { z } from 'zod';

/** お布施登録のバリデーションスキーマ */
export const createOfferingSchema = z
  .object({
    parishionerId: z.string().uuid('門徒を選択してください'),
    deceasedId: z.string().uuid().optional(),
    offeringTypeId: z.string().uuid('お布施種別を選択してください'),
    amount: z.number().int().min(0, '金額は0以上で入力してください').nullable().optional(),
    offeringDate: z.string().trim().min(1, '日付を入力してください'),
    isCollected: z.boolean(),
    memo: z.string().trim().optional(),
  })
  .refine(
    (data) => {
      // 受領済みの場合は金額必須
      if (data.isCollected && (data.amount === null || data.amount === undefined)) {
        return false;
      }
      return true;
    },
    { message: '受領済みの場合は金額を入力してください', path: ['amount'] }
  );

export type CreateOfferingFormData = z.infer<typeof createOfferingSchema>;

/** お布施更新のバリデーションスキーマ */
export const updateOfferingSchema = z
  .object({
    offeringTypeId: z.string().uuid().optional(),
    amount: z.number().int().min(0, '金額は0以上で入力してください').nullable().optional(),
    offeringDate: z.string().trim().optional(),
    isCollected: z.boolean().optional(),
    memo: z.string().trim().optional(),
  })
  .refine(
    (data) => {
      if (data.isCollected && (data.amount === null || data.amount === undefined)) {
        return false;
      }
      return true;
    },
    { message: '受領済みの場合は金額を入力してください', path: ['amount'] }
  );

export type UpdateOfferingFormData = z.infer<typeof updateOfferingSchema>;

/** お布施検索パラメータのバリデーション */
export const offeringSearchSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  offeringTypeId: z.string().uuid().optional(),
  isCollected: z.coerce.boolean().optional(),
  parishionerId: z.string().uuid().optional(),
  fiscalYear: z.coerce.number().int().optional(),
});

export type OfferingSearchFormData = z.infer<typeof offeringSearchSchema>;

/** お布施種別登録スキーマ（PRD 4.6.1） */
export const createOfferingTypeSchema = z.object({
  name: z.string().trim().min(1, '種別名を入力してください'),
  code: z
    .string()
    .trim()
    .min(1, 'コードを入力してください')
    .regex(/^[a-z0-9_]+$/, 'コードは半角英数字とアンダースコアのみです'),
  displayOrder: z.number().int().min(0, '表示順は0以上で入力してください'),
  memo: z.string().trim().optional(),
});

export type CreateOfferingTypeFormData = z.infer<typeof createOfferingTypeSchema>;

/** お布施種別更新スキーマ */
export const updateOfferingTypeSchema = z.object({
  name: z.string().trim().min(1, '種別名を入力してください').optional(),
  code: z
    .string()
    .trim()
    .min(1, 'コードを入力してください')
    .regex(/^[a-z0-9_]+$/, 'コードは半角英数字とアンダースコアのみです')
    .optional(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  memo: z.string().trim().optional(),
});

export type UpdateOfferingTypeFormData = z.infer<typeof updateOfferingTypeSchema>;

/** お布施集計パラメータのバリデーション */
export const offeringStatsSchema = z.object({
  from: z.string().min(1, '開始日は必須です'),
  to: z.string().min(1, '終了日は必須です'),
  parishionerId: z.string().uuid().optional(),
});

export type OfferingStatsFormData = z.infer<typeof offeringStatsSchema>;
