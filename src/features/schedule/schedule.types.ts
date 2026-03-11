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

/** 七日法要の定義（日数加算・ラベル・Deceasedカラム名の対応表） */
export const SEVEN_DAYS_TYPES: {
  type: SevenDaysType;
  daysOffset: number;
  label: string;
  field: string; // Deceased テーブルのカラム名
}[] = [
  { type: 'shonichi',   daysOffset: 6,  label: '初七日',          field: 'performShonichi' },
  { type: 'futananoka', daysOffset: 13, label: '二七日',          field: 'performFutananoka' },
  { type: 'minanoka',   daysOffset: 20, label: '三七日',          field: 'performMinanoka' },
  { type: 'yonanoka',   daysOffset: 27, label: '四七日',          field: 'performYonanoka' },
  { type: 'itsunanoka', daysOffset: 34, label: '五七日',          field: 'performItsunanoka' },
  { type: 'munanoka',   daysOffset: 41, label: '六七日',          field: 'performMunanoka' },
  { type: 'nanananoka', daysOffset: 48, label: '七七日（四十九日）', field: 'performNanananoka' },
];

/** 有効な七日法要タイプを取得する（Booleanフラグ→種別配列に変換） */
export function getEnabledSevenDaysTypes(
  settings: Record<string, unknown>
): SevenDaysType[] {
  return SEVEN_DAYS_TYPES
    .filter((t) => settings[t.field] === true)
    .map((t) => t.type);
}

/** 年回種別・定数（deceased.types.ts から再利用） */
export type { NenkaType } from '../deceased/deceased.types';
import { type NenkaType, NENKA_TYPES } from '../deceased/deceased.types';

/**
 * 年回の年数加算マッピング（PRD 8.1.2）
 * 例: '1st' → 命日の年 + 1年 = 1周忌
 *     '3rd' → 命日の年 + 2年 = 3回忌
 */
export const NENKA_YEAR_OFFSETS: Record<string, { yearsOffset: number; label: string; field: string }> = {
  '1st':  { yearsOffset: 1,  label: '1周忌', field: 'nenka1st' },
  '3rd':  { yearsOffset: 2,  label: '3回忌', field: 'nenka3rd' },
  '7th':  { yearsOffset: 6,  label: '7回忌', field: 'nenka7th' },
  '13th': { yearsOffset: 12, label: '13回忌', field: 'nenka13th' },
  '17th': { yearsOffset: 16, label: '17回忌', field: 'nenka17th' },
  '23rd': { yearsOffset: 22, label: '23回忌', field: 'nenka23rd' },
  '27th': { yearsOffset: 26, label: '27回忌', field: 'nenka27th' },
  '33rd': { yearsOffset: 32, label: '33回忌', field: 'nenka33rd' },
  '50th': { yearsOffset: 49, label: '50回忌', field: 'nenka50th' },
};

/** 有効な年回タイプを取得する（Booleanフラグ→種別配列に変換） */
export function getEnabledNenkaTypes(
  settings: Record<string, unknown>
): NenkaType[] {
  return (NENKA_TYPES as { value: NenkaType; field: string }[])
    .filter((t) => settings[t.field] === true)
    .map((t) => t.value);
}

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

/** 例外種別（月参り仮想化用） */
export type ExceptionType = 'RESCHEDULED' | 'CANCELLED';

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
  /** 内部用: 仮想スケジュールかどうか（API応答には含めない） */
  isVirtual?: boolean;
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
  exceptionType: string | null;
  originalDate: Date | null;
  offeringId: string | null;
  offeringAmount: number | null;
  offeringIsCollected: boolean;
  memo: string | null;
  parishioner: {
    id: string;
    familyName: string;
    givenName: string | null;
    address: string;
    phoneNumber: string | null;
    postalCode: string | null;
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

/**
 * 仮想スケジュール — ScheduleTemplate から動的計算された月参り予定
 * DBには存在せず、テンプレートのルールから毎回生成される
 */
export type VirtualSchedule = {
  id: string;                // "virtual-{templateId}-{yyyy}-{mm}" 形式
  templateId: string;
  templeId: string;
  parishionerId: string | null;
  deceasedId: null;          // 月参りは故人に紐づかない
  scheduledDate: Date;
  scheduledTime: null;
  label: string;
  scheduleType: 'monthly';
  isActive: true;
  isCompleted: false;
  completedAt: null;
  isModified: false;
  exceptionType: null;
  originalDate: null;
  offeringId: null;
  offeringAmount: null;
  offeringIsCollected: false;
  memo: null;
  isVirtual: true;
  parishioner: {
    id: string;
    familyName: string;
    givenName: string | null;
    address: string;
    phoneNumber: string | null;
  } | null;
  deceased: null;
  createdAt: Date;
  updatedAt: Date;
};
