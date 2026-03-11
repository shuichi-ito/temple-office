// 門徒管理 - Zodバリデーション
import { z } from 'zod';

/** ひらがなバリデーション正規表現（ひらがな・長音・スペース許可） */
const hiraganaRegex = /^[\u3040-\u309F\u30FC\s]+$/;

/** 門徒登録のバリデーションスキーマ */
export const createParishionerSchema = z.object({
  familyName: z.string().trim().min(1, '姓を入力してください'),
  familyNameKana: z
    .string()
    .trim()
    .min(1, '姓ふりがなを入力してください')
    .regex(hiraganaRegex, 'ふりがなはひらがなで入力してください'),
  givenName: z.string().trim().optional(),
  givenNameKana: z
    .string()
    .trim()
    .regex(hiraganaRegex, 'ふりがなはひらがなで入力してください')
    .optional()
    .or(z.literal('')),
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{3}-?\d{4})?$/, '郵便番号は「123-4567」または「1234567」の形式で入力してください')
    .optional(),
  address: z.string().trim().min(1, '住所を入力してください'),
  phoneNumber: z.string().trim().optional(),
  successorName: z.string().trim().optional(),
  successorPhone: z.string().trim().optional(),
  monthlyMemorialDay: z
    .union([
      z.number().int().min(1, '1〜31の範囲で入力してください').max(31, '1〜31の範囲で入力してください'),
      z.nan().transform(() => null),
      z.null(),
    ])
    .optional(),
  monthlyVisitEnabled: z.boolean().optional(),
  isShared: z.boolean().optional(),
  memo: z.string().optional(),
});

export type CreateParishionerFormData = z.infer<typeof createParishionerSchema>;

/** 門徒更新のバリデーションスキーマ（全フィールド任意 + isActive） */
export const updateParishionerSchema = createParishionerSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type UpdateParishionerFormData = z.infer<typeof updateParishionerSchema>;
