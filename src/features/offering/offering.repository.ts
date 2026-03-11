// お布施管理 - DB操作（Prismaクエリのみ）
import { getClient } from '@/lib/prisma';
import type { OfferingSearchParams, OfferingStatsParams } from './offering.types';

// ─── OfferingType ───

/** お布施種別一覧取得（表示順ソート） */
export async function findOfferingTypes(activeOnly: boolean = true) {
  return getClient().offeringType.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: { displayOrder: 'asc' },
  });
}

/** お布施種別を名前で取得（スケジュール完了時の自動マッピング用） */
export async function findOfferingTypeByName(name: string) {
  return getClient().offeringType.findFirst({ where: { name, isActive: true } });
}

/** お布施種別をIDで取得 */
export async function findOfferingTypeById(id: string) {
  return getClient().offeringType.findUnique({ where: { id } });
}

/** お布施種別を作成（PRD 4.6.1） */
export async function createOfferingType(data: {
  name: string;
  displayOrder: number;
  memo?: string;
  createdBy: string;
  updatedBy: string;
}) {
  return getClient().offeringType.create({ data });
}

/** お布施種別を更新 */
export async function updateOfferingType(
  id: string,
  data: {
    name?: string;
    displayOrder?: number;
    isActive?: boolean;
    memo?: string;
    updatedBy: string;
  }
) {
  return getClient().offeringType.update({ where: { id }, data });
}

/** お布施種別を無効化（isActive = false のみ。deletedAt はセットしない） */
export async function deactivateOfferingType(id: string, updatedBy: string) {
  return getClient().offeringType.update({
    where: { id },
    data: {
      isActive: false,
      updatedBy,
    },
  });
}

/** お布施種別を論理削除（deletedAt をセット。一覧から完全に除外される） */
export async function softDeleteOfferingType(id: string, deletedBy: string) {
  return getClient().offeringType.update({
    where: { id },
    data: {
      deletedAt: new Date(),
      deletedBy,
    },
  });
}

/** お布施種別に紐づく未お布施記録数をカウント（無効化制約用） */
export async function countUncollectedOfferingsByType(offeringTypeId: string) {
  return getClient().offering.count({
    where: { offeringTypeId, isCollected: false },
  });
}

/** お布施種別に紐づくお布施記録の全件数をカウント（削除制約用） */
export async function countOfferingsByType(offeringTypeId: string) {
  return getClient().offering.count({
    where: { offeringTypeId },
  });
}

/** 門徒に紐づくお布施記録の全件数をカウント（削除制約用） */
export async function countOfferingsByParishioner(parishionerId: string) {
  return getClient().offering.count({
    where: { parishionerId },
  });
}

/** 故人に紐づくお布施記録の全件数をカウント（削除制約用） */
export async function countOfferingsByDeceased(deceasedId: string) {
  return getClient().offering.count({
    where: { deceasedId },
  });
}

// ─── Offering ───

/** お布施記録一覧取得（フィルタ付き） */
export async function findOfferings(params: OfferingSearchParams) {
  const where: Record<string, unknown> = {
    templeId: params.templeId,
  };

  if (params.from || params.to) {
    const dateFilter: Record<string, Date> = {};
    if (params.from) dateFilter.gte = params.from;
    if (params.to) dateFilter.lte = params.to;
    where.offeringDate = dateFilter;
  }
  if (params.offeringTypeId) where.offeringTypeId = params.offeringTypeId;
  if (params.isCollected !== undefined) where.isCollected = params.isCollected;
  if (params.parishionerId) where.parishionerId = params.parishionerId;
  if (params.fiscalYear !== undefined) where.fiscalYear = params.fiscalYear;

  return getClient().offering.findMany({
    where,
    include: {
      parishioner: {
        select: { id: true, familyName: true, givenName: true },
      },
      offeringType: {
        select: { id: true, name: true },
      },
      deceased: {
        select: { id: true, secularName: true },
      },
    },
    orderBy: { offeringDate: 'desc' },
  });
}

/** お布施記録をIDで取得（詳細表示用） */
export async function findOfferingById(id: string) {
  return getClient().offering.findUnique({
    where: { id },
    include: {
      parishioner: {
        select: { id: true, familyName: true, givenName: true, address: true },
      },
      offeringType: {
        select: { id: true, name: true },
      },
      deceased: {
        select: { id: true, secularName: true, buddhistName: true },
      },
    },
  });
}

/** お布施記録を作成 */
export async function createOffering(data: {
  templeId: string;
  parishionerId: string;
  deceasedId?: string;
  offeringTypeId: string;
  amount?: number | null;
  offeringDate: Date;
  isCollected: boolean;
  collectedAt?: Date;
  fiscalYear: number;
  memo?: string | null;
  createdBy: string;
  updatedBy: string;
}) {
  return getClient().offering.create({ data });
}

/** お布施記録を更新 */
export async function updateOffering(
  id: string,
  data: {
    offeringTypeId?: string;
    amount?: number | null;
    offeringDate?: Date;
    isCollected?: boolean;
    collectedAt?: Date | null;
    memo?: string | null;
    updatedBy: string;
  }
) {
  return getClient().offering.update({ where: { id }, data });
}

/** お布施記録を論理削除 */
export async function softDeleteOffering(id: string, deletedBy: string) {
  return getClient().offering.update({
    where: { id },
    data: { deletedAt: new Date(), deletedBy },
  });
}

// ─── 集計 ───

/** 種別別お布施集計（Prisma groupBy） */
export async function aggregateOfferings(params: OfferingStatsParams) {
  const where: Record<string, unknown> = {
    templeId: params.templeId,
    isCollected: true,
    offeringDate: {
      gte: params.from,
      lte: params.to,
    },
  };
  if (params.parishionerId) where.parishionerId = params.parishionerId;

  // groupBy は $extends の論理削除フィルタ対象外のため、明示的に deletedAt: null を指定
  const grouped = await getClient().offering.groupBy({
    by: ['offeringTypeId'],
    where: { ...where, deletedAt: null },
    _count: { id: true },
    _sum: { amount: true },
  });

  // 種別名を取得するために種別IDを収集
  const typeIds = grouped.map((g) => g.offeringTypeId);
  const types = await getClient().offeringType.findMany({
    where: { id: { in: typeIds } },
    select: { id: true, name: true, displayOrder: true },
  });
  const typeMap = new Map(types.map((t) => [t.id, t]));

  return grouped
    .map((g) => {
      const type = typeMap.get(g.offeringTypeId);
      const count = g._count.id;
      const totalAmount = g._sum.amount ?? 0;
      return {
        offeringTypeId: g.offeringTypeId,
        name: type?.name ?? '不明',
        displayOrder: type?.displayOrder ?? 999,
        count,
        totalAmount,
        averageAmount: count > 0 ? Math.round(totalAmount / count) : 0,
      };
    })
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

/**
 * 門徒別お布施集計（PRD 4.6.5）
 * parishionerId で groupBy し、門徒名も返す
 */
export async function aggregateOfferingsByParishioner(params: OfferingStatsParams) {
  const where: Record<string, unknown> = {
    templeId: params.templeId,
    isCollected: true,
    offeringDate: {
      gte: params.from,
      lte: params.to,
    },
  };
  if (params.parishionerId) where.parishionerId = params.parishionerId;

  // groupBy は $extends の論理削除フィルタ対象外のため、明示的に deletedAt: null を指定
  const grouped = await getClient().offering.groupBy({
    by: ['parishionerId'],
    where: { ...where, deletedAt: null },
    _count: { id: true },
    _sum: { amount: true },
  });

  // 門徒名を取得
  const parishionerIds = grouped.map((g) => g.parishionerId);
  const parishioners = await getClient().parishioner.findMany({
    where: { id: { in: parishionerIds } },
    select: { id: true, familyName: true, givenName: true, familyNameKana: true },
  });
  const pMap = new Map(parishioners.map((p) => [p.id, p]));

  return grouped
    .map((g) => {
      const p = pMap.get(g.parishionerId);
      const count = g._count.id;
      const totalAmount = g._sum.amount ?? 0;
      return {
        parishionerId: g.parishionerId,
        familyName: p?.familyName ?? '不明',
        givenName: p?.givenName ?? null,
        familyNameKana: p?.familyNameKana ?? '',
        count,
        totalAmount,
        averageAmount: count > 0 ? Math.round(totalAmount / count) : 0,
      };
    })
    .sort((a, b) => a.familyNameKana.localeCompare(b.familyNameKana, 'ja'));
}

/**
 * 月別お布施集計（PRD 4.6.5）
 * Prisma の groupBy は日付の月単位グルーピングをサポートしないため、
 * 全レコードを取得してJS側で集計する
 */
export async function aggregateOfferingsByMonth(params: OfferingStatsParams) {
  const where: Record<string, unknown> = {
    templeId: params.templeId,
    isCollected: true,
    offeringDate: {
      gte: params.from,
      lte: params.to,
    },
  };
  if (params.parishionerId) where.parishionerId = params.parishionerId;

  const offerings = await getClient().offering.findMany({
    where,
    select: { offeringDate: true, amount: true },
    orderBy: { offeringDate: 'asc' },
  });

  // 月ごとに集計
  const monthMap = new Map<string, { count: number; totalAmount: number }>();
  for (const o of offerings) {
    const d = new Date(o.offeringDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const entry = monthMap.get(key) ?? { count: 0, totalAmount: 0 };
    entry.count++;
    entry.totalAmount += o.amount ?? 0;
    monthMap.set(key, entry);
  }

  return Array.from(monthMap.entries())
    .map(([month, data]) => ({
      month,
      count: data.count,
      totalAmount: data.totalAmount,
      averageAmount: data.count > 0 ? Math.round(data.totalAmount / data.count) : 0,
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

// ─── FiscalYearClosing ───

/** 会計年度の締め状態を取得 */
export async function findFiscalYearClosing(templeId: string, fiscalYear: number) {
  return getClient().fiscalYearClosing.findUnique({
    where: { templeId_fiscalYear: { templeId, fiscalYear } },
  });
}
