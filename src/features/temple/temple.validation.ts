// 寺院管理 - Zodバリデーション
import { z } from 'zod';

/** 寺院登録のバリデーションスキーマ */
export const createTempleSchema = z.object({
  name: z.string().trim().min(1, '寺院名を入力してください'),
  nameKana: z
    .string()
    .trim()
    .min(1, '寺院名ふりがなを入力してください')
    .regex(/^[\u3040-\u309F\u30FC\s]+$/, 'ふりがなはひらがなで入力してください'),
  type: z.enum(['temple', 'personal'], {
    error: '種別を選択してください',
  }),
  fiscalYearStartMonth: z
    .number()
    .int()
    .min(1, '1〜12の範囲で入力してください')
    .max(12, '1〜12の範囲で入力してください'),
  postalCode: z.string().trim().optional(),
  address: z.string().trim().optional(),
  phoneNumber: z.string().trim().optional(),
  memo: z.string().trim().optional(),
});

export type CreateTempleFormData = z.infer<typeof createTempleSchema>;

/** 寺院更新のバリデーションスキーマ（全フィールド任意） */
export const updateTempleSchema = createTempleSchema.partial();

export type UpdateTempleFormData = z.infer<typeof updateTempleSchema>;
