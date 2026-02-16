// お布施管理 - ビジネスロジック

import { getFiscalYear } from '@/lib/fiscal-year';
import type {
  CreateOfferingInput,
  UpdateOfferingInput,
  OfferingSearchParams,
  OfferingStatsParams,
  OfferingListItem,
  OfferingDetail,
  OfferingStatsResponse,
  OfferingMultiStatsResponse,
} from './offering.types';
import {
  findOfferingTypes,
  findOfferingTypeByCode,
  findOfferingTypeById,
  findOfferingTypeByCodeExcluding,
  createOfferingType as createOfferingTypeInRepo,
  updateOfferingType as updateOfferingTypeInRepo,
  softDeleteOfferingType,
  countUncollectedOfferingsByType,
  findOfferingById as findOfferingByIdFromRepo,
  findOfferings,
  createOffering,
  updateOffering as updateOfferingInRepo,
  softDeleteOffering,
  findFiscalYearClosing,
  aggregateOfferings,
  aggregateOfferingsByMonth,
  aggregateOfferingsByParishioner,
} from './offering.repository';

// ─── 権限チェック ───

/** お布施閲覧権限: 全ロール */
export function canViewOffering(role: string): boolean {
  return ['manager', 'staff', 'viewer'].includes(role);
}

/** お布施編集権限: 管理者 / スタッフ */
export function canEditOffering(role: string): boolean {
  return ['manager', 'staff'].includes(role);
}

/** お布施種別管理権限: 管理者（PRD 4.6.1） */
export function canManageOfferingType(role: string): boolean {
  return role === 'manager';
}

// ─── お布施種別 ───

/** お布施種別一覧取得 */
export async function getOfferingTypes(activeOnly: boolean = true) {
  return findOfferingTypes(activeOnly);
}

/** コードからお布施種別を取得 */
export async function getOfferingTypeByCode(code: string) {
  return findOfferingTypeByCode(code);
}

/** お布施種別を登録（PRD 4.6.1） */
export async function registerOfferingType(
  input: { name: string; code: string; displayOrder: number; memo?: string },
  userId: string
) {
  // コード重複チェック
  const existing = await findOfferingTypeByCodeExcluding(input.code);
  if (existing) {
    throw new Error('このコードは既に使用されています');
  }

  return createOfferingTypeInRepo({
    ...input,
    createdBy: userId,
    updatedBy: userId,
  });
}

/** お布施種別を更新 */
export async function editOfferingType(
  id: string,
  input: { name?: string; code?: string; displayOrder?: number; isActive?: boolean; memo?: string },
  userId: string
) {
  const type = await findOfferingTypeById(id);
  if (!type) {
    throw new Error('お布施種別が見つかりません');
  }

  // コード変更時は重複チェック
  if (input.code && input.code !== type.code) {
    const existing = await findOfferingTypeByCodeExcluding(input.code, id);
    if (existing) {
      throw new Error('このコードは既に使用されています');
    }
  }

  return updateOfferingTypeInRepo(id, {
    ...input,
    updatedBy: userId,
  });
}

/** お布施種別を無効化（論理削除） */
export async function removeOfferingType(id: string, userId: string) {
  const type = await findOfferingTypeById(id);
  if (!type) {
    throw new Error('お布施種別が見つかりません');
  }

  // 未受領の記録がある場合は無効化不可
  const uncollectedCount = await countUncollectedOfferingsByType(id);
  if (uncollectedCount > 0) {
    throw new Error(`未受領の記録が${uncollectedCount}件あります。先に受領処理を完了してください`);
  }

  return softDeleteOfferingType(id, userId);
}

// ─── 会計年度チェック ───

/**
 * 会計年度が締め済みかチェック（PRD 4.6.4）
 * 締め済みの場合はエラーをスロー
 */
async function ensureFiscalYearNotClosed(templeId: string, fiscalYear: number) {
  const closing = await findFiscalYearClosing(templeId, fiscalYear);
  if (closing?.isClosed) {
    throw new Error(`会計年度 ${fiscalYear} は締め済みのため変更できません`);
  }
}

// ─── 集計 ───

/** お布施集計（種別別・合計）— PRD 4.6.5 */
export async function getOfferingStats(params: OfferingStatsParams): Promise<OfferingStatsResponse> {
  const byType = await aggregateOfferings(params);

  const totalAmount = byType.reduce((sum, t) => sum + t.totalAmount, 0);
  const count = byType.reduce((sum, t) => sum + t.count, 0);

  return {
    summary: {
      totalAmount,
      count,
      averageAmount: count > 0 ? Math.round(totalAmount / count) : 0,
    },
    byType: byType.map(({ offeringTypeId, name, count, totalAmount, averageAmount }) => ({
      offeringTypeId,
      name,
      count,
      totalAmount,
      averageAmount,
    })),
  };
}

/**
 * 多軸お布施集計（種別別・月別・門徒別）— PRD 4.6.5
 * 1回の API 呼び出しで全軸のデータを返す
 */
export async function getOfferingMultiStats(params: OfferingStatsParams): Promise<OfferingMultiStatsResponse> {
  const [byType, byMonth, byParishioner] = await Promise.all([
    aggregateOfferings(params),
    aggregateOfferingsByMonth(params),
    aggregateOfferingsByParishioner(params),
  ]);

  const totalAmount = byType.reduce((sum, t) => sum + t.totalAmount, 0);
  const count = byType.reduce((sum, t) => sum + t.count, 0);

  return {
    summary: {
      totalAmount,
      count,
      averageAmount: count > 0 ? Math.round(totalAmount / count) : 0,
    },
    byType: byType.map(({ offeringTypeId, name, count, totalAmount, averageAmount }) => ({
      offeringTypeId,
      name,
      count,
      totalAmount,
      averageAmount,
    })),
    byMonth,
    byParishioner: byParishioner.map(({ parishionerId, familyName, givenName, count, totalAmount, averageAmount }) => ({
      parishionerId,
      familyName,
      givenName,
      count,
      totalAmount,
      averageAmount,
    })),
  };
}

// ─── お布施記録 CRUD ───

/** お布施記録一覧取得 */
export async function getOfferings(params: OfferingSearchParams): Promise<OfferingListItem[]> {
  const offerings = await findOfferings(params);
  return offerings.map((o) => ({
    id: o.id,
    offeringDate: o.offeringDate,
    amount: o.amount,
    isCollected: o.isCollected,
    fiscalYear: o.fiscalYear,
    memo: o.memo,
    parishioner: {
      id: o.parishioner.id,
      familyName: o.parishioner.familyName,
      givenName: o.parishioner.givenName,
    },
    offeringType: {
      id: o.offeringType.id,
      name: o.offeringType.name,
      code: o.offeringType.code,
    },
    deceased: o.deceased
      ? { id: o.deceased.id, secularName: o.deceased.secularName }
      : null,
  }));
}

/** お布施記録詳細取得 */
export async function getOfferingById(id: string): Promise<OfferingDetail> {
  const offering = await findOfferingByIdFromRepo(id);
  if (!offering) {
    throw new Error('お布施記録が見つかりません');
  }

  return {
    id: offering.id,
    offeringDate: offering.offeringDate,
    amount: offering.amount,
    isCollected: offering.isCollected,
    collectedAt: offering.collectedAt,
    fiscalYear: offering.fiscalYear,
    memo: offering.memo,
    parishioner: {
      id: offering.parishioner.id,
      familyName: offering.parishioner.familyName,
      givenName: offering.parishioner.givenName,
      address: offering.parishioner.address,
    },
    offeringType: {
      id: offering.offeringType.id,
      name: offering.offeringType.name,
      code: offering.offeringType.code,
    },
    deceased: offering.deceased
      ? {
          id: offering.deceased.id,
          secularName: offering.deceased.secularName,
          buddhistName: offering.deceased.buddhistName,
        }
      : null,
    createdAt: offering.createdAt,
    updatedAt: offering.updatedAt,
  };
}

/**
 * お布施記録を手動登録（PRD 4.6.3）
 * スケジュールに紐づかない寄付等に使用
 */
export async function registerOffering(
  input: CreateOfferingInput,
  templeId: string,
  fiscalYearStartMonth: number,
  userId: string
) {
  const offeringDate = new Date(input.offeringDate);
  const fiscalYear = getFiscalYear(offeringDate, fiscalYearStartMonth);

  // 締め済みチェック
  await ensureFiscalYearNotClosed(templeId, fiscalYear);

  return createOffering({
    templeId,
    parishionerId: input.parishionerId,
    deceasedId: input.deceasedId,
    offeringTypeId: input.offeringTypeId,
    amount: input.isCollected ? input.amount : null,
    offeringDate,
    isCollected: input.isCollected,
    collectedAt: input.isCollected ? new Date() : undefined,
    fiscalYear,
    memo: input.memo,
    createdBy: userId,
    updatedBy: userId,
  });
}

/** お布施記録を更新（締め済み年度は不可） */
export async function editOffering(
  id: string,
  input: UpdateOfferingInput,
  templeId: string,
  userId: string
) {
  const offering = await findOfferingByIdFromRepo(id);
  if (!offering) {
    throw new Error('お布施記録が見つかりません');
  }

  // 締め済みチェック
  await ensureFiscalYearNotClosed(templeId, offering.fiscalYear);

  const isCollected = input.isCollected ?? offering.isCollected;

  return updateOfferingInRepo(id, {
    offeringTypeId: input.offeringTypeId,
    amount: isCollected ? (input.amount ?? offering.amount) : null,
    offeringDate: input.offeringDate ? new Date(input.offeringDate) : undefined,
    isCollected,
    collectedAt: isCollected && !offering.isCollected ? new Date() : undefined,
    memo: input.memo,
    updatedBy: userId,
  });
}

/** お布施記録を論理削除（締め済み年度は不可） */
export async function removeOffering(
  id: string,
  templeId: string,
  userId: string
) {
  const offering = await findOfferingByIdFromRepo(id);
  if (!offering) {
    throw new Error('お布施記録が見つかりません');
  }

  await ensureFiscalYearNotClosed(templeId, offering.fiscalYear);

  return softDeleteOffering(id, userId);
}
