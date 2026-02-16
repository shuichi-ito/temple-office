// 年度締め - 型定義・DTO

/** 年度締め一覧の1件 */
export type FiscalYearClosingItem = {
  fiscalYear: number;
  isClosed: boolean;
  closedAt: Date | null;
  closedBy: string | null;
  totalAmount: number | null;
  offeringCount: number | null;
};

/** 年度締め実行入力 */
export type CloseFiscalYearInput = {
  fiscalYear: number;
};
