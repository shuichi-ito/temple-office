// パスワードリセット - Zodバリデーション（PRD 4.1.3）
import { z } from 'zod';

/** リセット申請スキーマ */
export const requestResetSchema = z.object({
  email: z.string().trim().email('有効なメールアドレスを入力してください'),
});

export type RequestResetFormData = z.infer<typeof requestResetSchema>;

/** パスワード変更スキーマ */
export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'トークンが必要です'),
  password: z.string().min(8, 'パスワードは8文字以上で入力してください'),
  passwordConfirm: z.string().min(1, 'パスワード（確認）を入力してください'),
}).refine((data) => data.password === data.passwordConfirm, {
  message: 'パスワードが一致しません',
  path: ['passwordConfirm'],
});

export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
