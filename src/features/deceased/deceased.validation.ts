// 故人管理 - Zodバリデーション
import { z } from 'zod';

/** ひらがなバリデーション正規表現 */
const hiraganaRegex = /^[\u3040-\u309F\u30FC\s]+$/;

/** 故人登録のバリデーションスキーマ */
export const createDeceasedSchema = z.object({
  secularName: z.string().trim().min(1, '俗名を入力してください'),
  secularNameKana: z
    .string()
    .trim()
    .min(1, '俗名ふりがなを入力してください')
    .regex(hiraganaRegex, 'ふりがなはひらがなで入力してください'),
  buddhistName: z.string().trim().min(1, '法名を入力してください'),
  relationship: z.string().trim().nullable().optional(),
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
  nenka1st: z.boolean().optional(),
  nenka3rd: z.boolean().optional(),
  nenka7th: z.boolean().optional(),
  nenka13th: z.boolean().optional(),
  nenka17th: z.boolean().optional(),
  nenka23rd: z.boolean().optional(),
  nenka27th: z.boolean().optional(),
  nenka33rd: z.boolean().optional(),
  nenka50th: z.boolean().optional(),
  memo: z.string().trim().optional(),
});

export type CreateDeceasedFormData = z.infer<typeof createDeceasedSchema>;

/** 故人更新のバリデーションスキーマ（全フィールド任意） */
export const updateDeceasedSchema = createDeceasedSchema.partial();

export type UpdateDeceasedFormData = z.infer<typeof updateDeceasedSchema>;
