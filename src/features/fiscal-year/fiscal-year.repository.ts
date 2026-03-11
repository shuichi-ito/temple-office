// 年度締め - DB操作（Prismaクエリのみ）
import { getClient } from '@/lib/prisma';

/** 年度締め一覧取得（年度降順） */
export async function findFiscalYearClosings(templeId: string) {
  return getClient().fiscalYearClosing.findMany({
    where: { templeId },
    orderBy: { fiscalYear: 'desc' },
  });
}

/** 年度締めを取得（templeId + fiscalYear） */
export async function findFiscalYearClosing(templeId: string, fiscalYear: number) {
  return getClient().fiscalYearClosing.findUnique({
    where: { templeId_fiscalYear: { templeId, fiscalYear } },
  });
}

/** 年度締めを作成または更新 */
export async function upsertFiscalYearClosing(data: {
  templeId: string;
  fiscalYear: number;
  isClosed: boolean;
  closedAt: Date | null;
  closedBy: string | null;
  totalAmount: number | null;
  offeringCount: number | null;
  createdBy: string;
  updatedBy: string;
}) {
  return getClient().fiscalYearClosing.upsert({
    where: {
      templeId_fiscalYear: {
        templeId: data.templeId,
        fiscalYear: data.fiscalYear,
      },
    },
    create: data,
    update: {
      isClosed: data.isClosed,
      closedAt: data.closedAt,
      closedBy: data.closedBy,
      totalAmount: data.totalAmount,
      offeringCount: data.offeringCount,
      updatedBy: data.updatedBy,
    },
  });
}

/** 指定寺院の全会計年度を取得（Offering テーブルから） */
export async function findDistinctFiscalYears(templeId: string): Promise<number[]> {
  // groupBy は $extends の論理削除フィルタ対象外のため、明示的に deletedAt: null を指定
  const result = await getClient().offering.groupBy({
    by: ['fiscalYear'],
    where: { templeId, deletedAt: null },
    orderBy: { fiscalYear: 'desc' },
  });
  return result.map((r) => r.fiscalYear);
}

/** 指定年度のお布施集計（受領済みのみ） */
export async function aggregateOfferingsByFiscalYear(
  templeId: string,
  fiscalYear: number
): Promise<{ totalAmount: number; count: number }> {
  // aggregate は $extends の論理削除フィルタ対象外のため、明示的に deletedAt: null を指定
  const result = await getClient().offering.aggregate({
    where: {
      templeId,
      fiscalYear,
      isCollected: true,
      deletedAt: null,
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  return {
    totalAmount: result._sum.amount ?? 0,
    count: result._count.id,
  };
}
