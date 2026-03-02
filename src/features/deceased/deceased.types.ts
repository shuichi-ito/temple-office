// 故人管理 - 型定義・DTO

/** 年回種別 */
export type NenkaType = '1st' | '3rd' | '7th' | '13th' | '17th' | '23rd' | '27th' | '33rd' | '50th';

/** 年回種別の一覧（UI表示用） */
export const NENKA_TYPES: { value: NenkaType; label: string }[] = [
  { value: '1st', label: '1周忌' },
  { value: '3rd', label: '3回忌' },
  { value: '7th', label: '7回忌' },
  { value: '13th', label: '13回忌' },
  { value: '17th', label: '17回忌' },
  { value: '23rd', label: '23回忌' },
  { value: '27th', label: '27回忌' },
  { value: '33rd', label: '33回忌' },
  { value: '50th', label: '50回忌' },
];

/** 性別 */
export type Gender = 'male' | 'female' | 'other';

/** 年回設定入力 */
export type NenkaSettingInput = {
  nenkaType: NenkaType;
  isEnabled: boolean;
};

/** 故人登録入力 */
export type CreateDeceasedInput = {
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  deathDate: string; // ISO日付文字列 YYYY-MM-DD
  gender: Gender;
  birthDate?: string; // ISO日付文字列 YYYY-MM-DD
  gravePostalCode?: string;
  graveAddress?: string;
  graveCemeteryName?: string;
  performShonichi?: boolean;
  performFutananoka?: boolean;
  performMinanoka?: boolean;
  performYonanoka?: boolean;
  performItsunanoka?: boolean;
  performMunanoka?: boolean;
  performNanananoka?: boolean;
  performHyakkaichi?: boolean;
  memo?: string;
  nenkaSettings?: NenkaSettingInput[];
};

/** 故人更新入力（全フィールド任意） */
export type UpdateDeceasedInput = Partial<CreateDeceasedInput>;

/** 故人一覧レスポンスの1件 */
export type DeceasedListItem = {
  id: string;
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  deathDate: Date;
  birthDate: Date | null;
  graveAddress: string | null;
  graveCemeteryName: string | null;
};

/** 年回設定レスポンス */
export type NenkaSettingItem = {
  id: string;
  nenkaType: string;
  isEnabled: boolean;
};

/** 故人詳細レスポンス */
export type DeceasedDetail = {
  id: string;
  parishionerId: string;
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  deathDate: Date;
  birthDate: Date | null;
  gender: string;
  gravePostalCode: string | null;
  graveAddress: string | null;
  graveCemeteryName: string | null;
  performShonichi: boolean;
  performFutananoka: boolean;
  performMinanoka: boolean;
  performYonanoka: boolean;
  performItsunanoka: boolean;
  performMunanoka: boolean;
  performNanananoka: boolean;
  performHyakkaichi: boolean;
  memo: string | null;
  nenkaSettings: NenkaSettingItem[];
  createdAt: Date;
  updatedAt: Date;
};
