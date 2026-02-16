// 徴収管理 - 型定義・DTO

/** 徴収種別マスタ */
export type OfferingTypeItem = {
  id: string;
  name: string;
  code: string;
  displayOrder: number;
  isActive: boolean;
  memo: string | null;
};

/**
 * スケジュール種別 → 徴収種別コードのマッピング（PRD 4.5.3）
 * スケジュール完了時に徴収種別を自動推定するために使用
 */
export const SCHEDULE_TO_OFFERING_TYPE_CODE: Record<string, string> = {
  monthly: 'gessanpo',
  nenka: 'houji',
  sevendays: 'shichinichi',
  hyakkaichi: 'hyakkaichi',
  custom: 'sonota',
};

/** 徴収登録入力 */
export type CreateOfferingInput = {
  parishionerId: string;
  deceasedId?: string;
  offeringTypeId: string;
  amount?: number | null;
  offeringDate: string; // ISO日付文字列
  isCollected: boolean;
  memo?: string;
};

/** 徴収更新入力（全フィールド任意） */
export type UpdateOfferingInput = Partial<CreateOfferingInput>;

/** 徴収検索パラメータ */
export type OfferingSearchParams = {
  templeId: string;
  from?: Date;
  to?: Date;
  offeringTypeId?: string;
  isCollected?: boolean;
  parishionerId?: string;
  fiscalYear?: number;
};

/** 徴収一覧レスポンスの1件 */
export type OfferingListItem = {
  id: string;
  offeringDate: Date;
  amount: number | null;
  isCollected: boolean;
  fiscalYear: number;
  memo: string | null;
  parishioner: {
    id: string;
    familyName: string;
    givenName: string | null;
  };
  offeringType: {
    id: string;
    name: string;
    code: string;
  };
  deceased: {
    id: string;
    secularName: string;
  } | null;
};

/** 徴収集計検索パラメータ */
export type OfferingStatsParams = {
  templeId: string;
  from: Date;
  to: Date;
  parishionerId?: string;
};

/** 種別別集計結果 */
export type OfferingStatsByType = {
  offeringTypeId: string;
  name: string;
  count: number;
  totalAmount: number;
  averageAmount: number;
};

/** 集計レスポンス */
export type OfferingStatsResponse = {
  summary: {
    totalAmount: number;
    count: number;
    averageAmount: number;
  };
  byType: OfferingStatsByType[];
};

/** 月別集計結果 */
export type OfferingStatsByMonth = {
  month: string; // "2025-04" 形式
  count: number;
  totalAmount: number;
  averageAmount: number;
};

/** 門徒別集計結果 */
export type OfferingStatsByParishioner = {
  parishionerId: string;
  familyName: string;
  givenName: string | null;
  count: number;
  totalAmount: number;
  averageAmount: number;
};

/** 多軸集計レスポンス（PRD 4.6.5） */
export type OfferingMultiStatsResponse = {
  summary: {
    totalAmount: number;
    count: number;
    averageAmount: number;
  };
  byType: OfferingStatsByType[];
  byMonth: OfferingStatsByMonth[];
  byParishioner: OfferingStatsByParishioner[];
};

/** 徴収詳細レスポンス */
export type OfferingDetail = {
  id: string;
  offeringDate: Date;
  amount: number | null;
  isCollected: boolean;
  collectedAt: Date | null;
  fiscalYear: number;
  memo: string | null;
  parishioner: {
    id: string;
    familyName: string;
    givenName: string | null;
    address: string;
  };
  offeringType: {
    id: string;
    name: string;
    code: string;
  };
  deceased: {
    id: string;
    secularName: string;
    buddhistName: string;
  } | null;
  createdAt: Date;
  updatedAt: Date;
};
