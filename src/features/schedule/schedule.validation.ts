// スケジュール管理 - Zodバリデーション
import { z } from 'zod';

/** スケジュール種別 */
const scheduleTypeEnum = z.enum(['monthly', 'nenka', 'sevendays', 'hyakkaichi', 'custom']);

/** スケジュール検索パラメータ（from / to 必須 — PRD: 50年分の全件取得禁止） */
export const scheduleSearchSchema = z.object({
  from: z.string().min(1, '開始日を指定してください'),
  to: z.string().min(1, '終了日を指定してください'),
  scheduleType: scheduleTypeEnum.optional(),
  isCompleted: z.coerce.boolean().optional(),
  isActive: z.coerce.boolean().optional(),
  parishionerId: z.string().uuid().optional(),
});

export type ScheduleSearchFormData = z.infer<typeof scheduleSearchSchema>;

/** スケジュール単一編集（日付・時刻変更） */
export const scheduleEditSchema = z.object({
  scheduledDate: z.string().trim().min(1, '予定日を入力してください'),
  scheduledTime: z.string().trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, '時刻は HH:mm 形式で入力してください')
    .nullable()
    .optional(),
  memo: z.string().trim().nullable().optional(),
});

export type ScheduleEditFormData = z.infer<typeof scheduleEditSchema>;

/** スケジュール完了（お布施記録作成） */
export const scheduleCompleteSchema = z.object({
  offeringTypeId: z.string().uuid().optional(),
  amount: z.number().int().min(0, '金額は0以上で入力してください').nullable().optional(),
  isCollected: z.boolean(),
  memo: z.string().trim().optional(),
});

export type ScheduleCompleteFormData = z.infer<typeof scheduleCompleteSchema>;

/** スケジュール一括変更（指定日以降） */
export const scheduleRescheduleSchema = z.object({
  newDay: z.number().int().min(1, '日は1以上').max(31, '日は31以下'),
  effectiveFrom: z.string().min(1, '適用開始日を指定してください'),
});

export type ScheduleRescheduleFormData = z.infer<typeof scheduleRescheduleSchema>;
