// 年度締め - Zodバリデーション
import { z } from 'zod';

/** 年度締め実行スキーマ */
export const closeFiscalYearSchema = z.object({
  fiscalYear: z.number().int().min(2000, '会計年度が不正です').max(2100, '会計年度が不正です'),
});

export type CloseFiscalYearFormData = z.infer<typeof closeFiscalYearSchema>;
