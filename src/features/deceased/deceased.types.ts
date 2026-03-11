// 故人管理 - 型定義・DTO

/** 年回種別 */
export type NenkaType = '1st' | '3rd' | '7th' | '13th' | '17th' | '23rd' | '27th' | '33rd' | '50th';

/** 年回種別の一覧（UI表示用 + Deceasedカラム名の対応表） */
export const NENKA_TYPES: { value: NenkaType; label: string; field: string }[] = [
  { value: '1st', label: '1周忌', field: 'nenka1st' },
  { value: '3rd', label: '3回忌', field: 'nenka3rd' },
  { value: '7th', label: '7回忌', field: 'nenka7th' },
  { value: '13th', label: '13回忌', field: 'nenka13th' },
  { value: '17th', label: '17回忌', field: 'nenka17th' },
  { value: '23rd', label: '23回忌', field: 'nenka23rd' },
  { value: '27th', label: '27回忌', field: 'nenka27th' },
  { value: '33rd', label: '33回忌', field: 'nenka33rd' },
  { value: '50th', label: '50回忌', field: 'nenka50th' },
];

/** 性別 */
export type Gender = 'male' | 'female' | 'other';

/** 故人登録入力 */
export type CreateDeceasedInput = {
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  relationship?: string | null; // 門徒との続柄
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
  nenka1st?: boolean;
  nenka3rd?: boolean;
  nenka7th?: boolean;
  nenka13th?: boolean;
  nenka17th?: boolean;
  nenka23rd?: boolean;
  nenka27th?: boolean;
  nenka33rd?: boolean;
  nenka50th?: boolean;
  memo?: string;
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

/** 故人詳細レスポンス */
export type DeceasedDetail = {
  id: string;
  parishionerId: string;
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  relationship: string | null;
  deathDate: Date;
  birthDate: Date | null;
  gender: string;
  isActive: boolean;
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
  nenka1st: boolean;
  nenka3rd: boolean;
  nenka7th: boolean;
  nenka13th: boolean;
  nenka17th: boolean;
  nenka23rd: boolean;
  nenka27th: boolean;
  nenka33rd: boolean;
  nenka50th: boolean;
  memo: string | null;
  createdAt: Date;
  updatedAt: Date;
};
