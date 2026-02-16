// 門徒管理 - Zodバリデーション
import { z } from 'zod';

/** ひらがなバリデーション正規表現（ひらがな・長音・スペース許可） */
const hiraganaRegex = /^[\u3040-\u309F\u30FC\s]+$/;

/** 門徒登録のバリデーションスキーマ */
export const createParishionerSchema = z.object({
  familyName: z.string().min(1, '姓を入力してください'),
  familyNameKana: z
    .string()
    .min(1, '姓ふりがなを入力してください')
    .regex(hiraganaRegex, 'ふりがなはひらがなで入力してください'),
  givenName: z.string().optional(),
  givenNameKana: z
    .string()
    .regex(hiraganaRegex, 'ふりがなはひらがなで入力してください')
    .optional()
    .or(z.literal('')),
  postalCode: z.string().optional(),
  address: z.string().min(1, '住所を入力してください'),
  phoneNumber: z.string().optional(),
  monthlyMemorialDay: z
    .number()
    .int()
    .min(1, '1〜31の範囲で入力してください')
    .max(31, '1〜31の範囲で入力してください')
    .optional()
    .nullable(),
  monthlyVisitEnabled: z.boolean().optional(),
  isShared: z.boolean().optional(),
  memo: z.string().optional(),
});

export type CreateParishionerFormData = z.infer<typeof createParishionerSchema>;

/** 門徒更新のバリデーションスキーマ（全フィールド任意） */
export const updateParishionerSchema = createParishionerSchema.partial();

export type UpdateParishionerFormData = z.infer<typeof updateParishionerSchema>;
