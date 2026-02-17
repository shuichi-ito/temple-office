// スケジュール管理 - 型定義・DTO

/** スケジュール種別 */
export type ScheduleType = 'monthly' | 'nenka' | 'sevendays' | 'hyakkaichi' | 'custom';

/** 七日法要種別 */
export type SevenDaysType =
  | 'shonichi'    // 初七日
  | 'futananoka'  // 二七日
  | 'minanoka'    // 三七日
  | 'yonanoka'    // 四七日
  | 'itsunanoka'  // 五七日
  | 'munanoka'    // 六七日
  | 'nanananoka'; // 七七日（四十九日）

/** 七日法要の定義（日数加算・ラベル対応表） */
export const SEVEN_DAYS_TYPES: { type: SevenDaysType; daysOffset: number; label: string }[] = [
  { type: 'shonichi',   daysOffset: 6,  label: '初七日' },
  { type: 'futananoka', daysOffset: 13, label: '二七日' },
  { type: 'minanoka',   daysOffset: 20, label: '三七日' },
  { type: 'yonanoka',   daysOffset: 27, label: '四七日' },
  { type: 'itsunanoka', daysOffset: 34, label: '五七日' },
  { type: 'munanoka',   daysOffset: 41, label: '六七日' },
  { type: 'nanananoka', daysOffset: 48, label: '七七日（四十九日）' },
];

/** 年回種別（deceased.types.ts の NenkaType を再利用） */
export type { NenkaType } from '../deceased/deceased.types';

/**
 * 年回の年数加算マッピング（PRD 8.1.2）
 * 例: '1st' → 命日の年 + 1年 = 1周忌
 *     '3rd' → 命日の年 + 2年 = 3回忌
 */
export const NENKA_YEAR_OFFSETS: Record<string, { yearsOffset: number; label: string }> = {
  '1st':  { yearsOffset: 1,  label: '1周忌' },
  '3rd':  { yearsOffset: 2,  label: '3回忌' },
  '7th':  { yearsOffset: 6,  label: '7回忌' },
  '13th': { yearsOffset: 12, label: '13回忌' },
  '17th': { yearsOffset: 16, label: '17回忌' },
  '23rd': { yearsOffset: 22, label: '23回忌' },
  '27th': { yearsOffset: 26, label: '27回忌' },
  '33rd': { yearsOffset: 32, label: '33回忌' },
  '50th': { yearsOffset: 49, label: '50回忌' },
};

/** スケジュール生成結果（DB保存前の中間データ） */
export type GeneratedSchedule = {
  scheduledDate: Date;
  label: string;
  scheduleType: ScheduleType;
  sevenDaysType?: SevenDaysType;
  nenkaType?: string;
};

/** スケジュール検索パラメータ */
export type ScheduleSearchParams = {
  templeId: string;
  from: Date;
  to: Date;
  scheduleType?: ScheduleType;
  isCompleted?: boolean;
  isActive?: boolean;
  parishionerId?: string;
};

/** スケジュール一覧レスポンスの1件 */
export type ScheduleListItem = {
  id: string;
  scheduledDate: Date;
  scheduledTime: string | null;
  label: string;
  scheduleType: string;
  isActive: boolean;
  isCompleted: boolean;
  isModified: boolean;
  parishioner: {
    id: string;
    familyName: string;
    givenName: string | null;
  } | null;
  deceased: {
    id: string;
    secularName: string;
    buddhistName: string;
  } | null;
};

/** スケジュール詳細レスポンス */
export type ScheduleDetail = {
  id: string;
  templateId: string | null;
  scheduledDate: Date;
  scheduledTime: string | null;
  label: string;
  scheduleType: string;
  isActive: boolean;
  isCompleted: boolean;
  completedAt: Date | null;
  isModified: boolean;
  offeringId: string | null;
  memo: string | null;
  parishioner: {
    id: string;
    familyName: string;
    givenName: string | null;
    address: string;
    phoneNumber: string | null;
  } | null;
  deceased: {
    id: string;
    secularName: string;
    buddhistName: string;
    deathDate: Date;
    graveAddress: string | null;
    graveCemeteryName: string | null;
  } | null;
  createdAt: Date;
  updatedAt: Date;
};
