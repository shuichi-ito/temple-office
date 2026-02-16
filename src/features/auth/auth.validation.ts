// 認証 - Zodバリデーション
import { z } from 'zod';

/** 初期セットアップのバリデーションスキーマ */
export const setupSchema = z
  .object({
    setupCode: z.string().trim().min(1, 'セットアップコードを入力してください'),
    // 管理者情報
    email: z.string().trim().email('有効なメールアドレスを入力してください'),
    password: z.string().min(8, 'パスワードは8文字以上で入力してください'),
    passwordConfirm: z.string().min(1, 'パスワード（確認）を入力してください'),
    name: z.string().trim().min(1, '名前を入力してください'),
    nameKana: z
      .string()
      .trim()
      .min(1, 'ふりがなを入力してください')
      .regex(/^[\u3040-\u309F\u30FC\s]+$/, 'ふりがなはひらがなで入力してください'),
    // 寺院情報
    templeName: z.string().trim().min(1, '寺院名を入力してください'),
    templeNameKana: z
      .string()
      .trim()
      .min(1, '寺院名ふりがなを入力してください')
      .regex(/^[\u3040-\u309F\u30FC\s]+$/, 'ふりがなはひらがなで入力してください'),
    templeType: z.enum(['temple', 'personal'], {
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
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: 'パスワードが一致しません',
    path: ['passwordConfirm'],
  });

export type SetupFormData = z.infer<typeof setupSchema>;

/** ログインのバリデーションスキーマ */
export const loginSchema = z.object({
  email: z.string().trim().email('有効なメールアドレスを入力してください'),
  password: z.string().min(1, 'パスワードを入力してください'),
});

export type LoginFormData = z.infer<typeof loginSchema>;
