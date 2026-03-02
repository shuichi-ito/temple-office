// 故人管理 - Zodバリデーション
import { z } from 'zod';

/** ひらがなバリデーション正規表現 */
const hiraganaRegex = /^[\u3040-\u309F\u30FC\s]+$/;

/** 年回種別のenum */
const nenkaTypeEnum = z.enum(['1st', '3rd', '7th', '13th', '17th', '23rd', '27th', '33rd', '50th']);

/** 年回設定のスキーマ */
const nenkaSettingSchema = z.object({
  nenkaType: nenkaTypeEnum,
  isEnabled: z.boolean(),
});

/** 故人登録のバリデーションスキーマ */
export const createDeceasedSchema = z.object({
  secularName: z.string().trim().min(1, '俗名を入力してください'),
  secularNameKana: z
    .string()
    .trim()
    .min(1, '俗名ふりがなを入力してください')
    .regex(hiraganaRegex, 'ふりがなはひらがなで入力してください'),
  buddhistName: z.string().trim().min(1, '法名を入力してください'),
  deathDate: z.string().trim().min(1, '命日を入力してください'),
  gender: z.enum(['male', 'female', 'other'], {
    error: '性別を選択してください',
  }),
  birthDate: z.string().trim().optional(),
  gravePostalCode: z.string().trim().optional(),
  graveAddress: z.string().trim().optional(),
  graveCemeteryName: z.string().trim().optional(),
  performShonichi: z.boolean().optional(),
  performFutananoka: z.boolean().optional(),
  performMinanoka: z.boolean().optional(),
  performYonanoka: z.boolean().optional(),
  performItsunanoka: z.boolean().optional(),
  performMunanoka: z.boolean().optional(),
  performNanananoka: z.boolean().optional(),
  performHyakkaichi: z.boolean().optional(),
  memo: z.string().trim().optional(),
  nenkaSettings: z.array(nenkaSettingSchema).optional(),
});

export type CreateDeceasedFormData = z.infer<typeof createDeceasedSchema>;

/** 故人更新のバリデーションスキーマ（全フィールド任意） */
export const updateDeceasedSchema = createDeceasedSchema.partial();

export type UpdateDeceasedFormData = z.infer<typeof updateDeceasedSchema>;
