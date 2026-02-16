// 年度締め - ビジネスロジック（PRD 4.7）

import type { FiscalYearClosingItem } from './fiscal-year.types';
import {
  findFiscalYearClosings,
  findFiscalYearClosing,
  upsertFiscalYearClosing,
  findDistinctFiscalYears,
  aggregateOfferingsByFiscalYear,
} from './fiscal-year.repository';

// ─── 権限チェック ───

/** 年度締め権限: 管理者のみ（PRD 4.7.1） */
export function canCloseFiscalYear(role: string): boolean {
  return role === 'manager';
}

// ─── 年度締め一覧 ───

/**
 * 年度締め一覧を取得（PRD 4.7.3）
 * Offering テーブルに存在する全年度 + FiscalYearClosing レコードをマージ
 */
export async function getFiscalYearClosings(templeId: string): Promise<FiscalYearClosingItem[]> {
  const [closings, distinctYears] = await Promise.all([
    findFiscalYearClosings(templeId),
    findDistinctFiscalYears(templeId),
  ]);

  const closingMap = new Map(closings.map((c) => [c.fiscalYear, c]));

  // Offering に存在する年度と Closing レコードの年度を統合
  const allYears = new Set([
    ...distinctYears,
    ...closings.map((c) => c.fiscalYear),
  ]);

  const items: FiscalYearClosingItem[] = [];
  for (const year of allYears) {
    const closing = closingMap.get(year);
    items.push({
      fiscalYear: year,
      isClosed: closing?.isClosed ?? false,
      closedAt: closing?.closedAt ?? null,
      closedBy: closing?.closedBy ?? null,
      totalAmount: closing?.totalAmount ?? null,
      offeringCount: closing?.offeringCount ?? null,
    });
  }

  // 年度降順
  items.sort((a, b) => b.fiscalYear - a.fiscalYear);

  return items;
}

// ─── 年度締め実行 ───

/**
 * 年度締めを実行（PRD 4.7.1）
 * 1. 既に締め済みでないか確認
 * 2. 該当年度のお布施記録を集計
 * 3. FiscalYearClosing レコードを作成/更新
 */
export async function closeFiscalYear(
  templeId: string,
  fiscalYear: number,
  userId: string
): Promise<FiscalYearClosingItem> {
  // 既に締め済みか確認
  const existing = await findFiscalYearClosing(templeId, fiscalYear);
  if (existing?.isClosed) {
    throw new Error(`${fiscalYear}年度は既に締め済みです`);
  }

  // 該当年度のお布施集計
  const { totalAmount, count } = await aggregateOfferingsByFiscalYear(templeId, fiscalYear);

  // FiscalYearClosing を作成/更新
  const closing = await upsertFiscalYearClosing({
    templeId,
    fiscalYear,
    isClosed: true,
    closedAt: new Date(),
    closedBy: userId,
    totalAmount,
    offeringCount: count,
    createdBy: userId,
    updatedBy: userId,
  });

  return {
    fiscalYear: closing.fiscalYear,
    isClosed: closing.isClosed,
    closedAt: closing.closedAt,
    closedBy: closing.closedBy,
    totalAmount: closing.totalAmount,
    offeringCount: closing.offeringCount,
  };
}
