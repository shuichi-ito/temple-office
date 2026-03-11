// お布施管理 - ビジネスロジック

import { assertNotStale } from '@/lib/optimistic-lock';
import { getClient } from '@/lib/prisma';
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
  findOfferingTypeById,
  createOfferingType as createOfferingTypeInRepo,
  updateOfferingType as updateOfferingTypeInRepo,
  deactivateOfferingType,
  softDeleteOfferingType,
  countUncollectedOfferingsByType,
  countOfferingsByType,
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

// ─── お布施種別 ───

/** お布施種別一覧取得 */
export async function getOfferingTypes(activeOnly: boolean = true) {
  return findOfferingTypes(activeOnly);
}

/** お布施種別を登録（PRD 4.6.1） */
export async function registerOfferingType(
  input: { name: string; displayOrder: number; memo?: string },
  userId: string
) {
  return createOfferingTypeInRepo({
    ...input,
    createdBy: userId,
    updatedBy: userId,
  });
}

/** お布施種別を更新 */
export async function editOfferingType(
  id: string,
  input: { name?: string; displayOrder?: number; isActive?: boolean; memo?: string },
  userId: string,
  clientUpdatedAt?: string
) {
  const type = await findOfferingTypeById(id);
  if (!type) {
    throw new Error('お布施種別が見つかりません');
  }
  if (clientUpdatedAt) assertNotStale(type.updatedAt, clientUpdatedAt);

  return updateOfferingTypeInRepo(id, {
    ...input,
    updatedBy: userId,
  });
}

/**
 * お布施種別を無効化（isActive = false。論理削除ではない）
 * 未受領の記録がある場合は無効化不可
 */
export async function deactivateOfferingTypeService(id: string, userId: string) {
  const type = await findOfferingTypeById(id);
  if (!type) {
    throw new Error('お布施種別が見つかりません');
  }

  const uncollectedCount = await countUncollectedOfferingsByType(id);
  if (uncollectedCount > 0) {
    throw new Error(`未受領の記録が${uncollectedCount}件あります。先に受領処理を完了してください`);
  }

  return deactivateOfferingType(id, userId);
}

/**
 * お布施種別を削除（論理削除: deletedAt セット）
 * 過去のお布施記録が1件でもある場合は削除不可→無効化を案内
 */
export async function removeOfferingType(id: string, userId: string) {
  const type = await findOfferingTypeById(id);
  if (!type) {
    throw new Error('お布施種別が見つかりません');
  }

  const offeringCount = await countOfferingsByType(id);
  if (offeringCount > 0) {
    throw new Error(`この種別は過去のお布施記録が${offeringCount}件あるため削除できません。削除ではなく無効化をご利用ください`);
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

  // スケジュール紐づきの有無（削除ボタン表示制御用）
  const linkedSchedule = await getClient().schedule.findFirst({
    where: { offeringId: id, deletedAt: null },
    select: { id: true },
  });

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
    },
    deceased: offering.deceased
      ? {
          id: offering.deceased.id,
          secularName: offering.deceased.secularName,
          buddhistName: offering.deceased.buddhistName,
        }
      : null,
    hasLinkedSchedule: !!linkedSchedule,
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
  userId: string,
  clientUpdatedAt?: string
) {
  const offering = await findOfferingByIdFromRepo(id);
  if (!offering) {
    throw new Error('お布施記録が見つかりません');
  }
  if (clientUpdatedAt) assertNotStale(offering.updatedAt, clientUpdatedAt);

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

/** お布施記録を削除（締め済み年度は不可。受領済みはforce必須）
 * - 紐づくスケジュールがある場合: 論理削除せず未受領（isCollected=false, amount=null）に変更
 * - 紐づくスケジュールがない場合: 論理削除
 * @returns action: 'deleted'（論理削除）または 'reset'（未受領にリセット）
 */
export async function removeOffering(
  id: string,
  templeId: string,
  userId: string,
  force?: boolean
): Promise<{ action: 'deleted' | 'reset' }> {
  const offering = await findOfferingByIdFromRepo(id);
  if (!offering) {
    throw new Error('お布施記録が見つかりません');
  }

  await ensureFiscalYearNotClosed(templeId, offering.fiscalYear);

  // 受領済みお布施の削除は force フラグが必要（税務データ保全）
  if (offering.isCollected && !force) {
    throw new Error('受領済みのお布施記録です。削除するには確認が必要です');
  }

  // 紐づくスケジュールがあれば未受領に変更（スケジュール詳細でお布施記録を維持するため）
  const linkedSchedule = await getClient().schedule.findFirst({
    where: { offeringId: id, deletedAt: null },
    select: { id: true },
  });

  if (linkedSchedule) {
    await updateOfferingInRepo(id, {
      isCollected: false,
      amount: null,
      collectedAt: null,
      updatedBy: userId,
    });
    return { action: 'reset' };
  }

  await softDeleteOffering(id, userId);
  return { action: 'deleted' };
}
