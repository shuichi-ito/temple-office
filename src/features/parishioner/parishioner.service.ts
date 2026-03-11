// 門徒管理 - ビジネスロジック
import { assertNotStale } from '@/lib/optimistic-lock';
import { ensureNoRelatedOfferings } from '@/lib/deletion-guard';
import type { CreateParishionerInput, UpdateParishionerInput, ParishionerSearchParams } from './parishioner.types';
import {
  findParishioners,
  findParishionerById,
  createParishioner,
  updateParishioner,
  softDeleteParishioner,
  countActiveSchedulesByParishioner,
  deactivateParishioner,
  activateParishioner,
} from './parishioner.repository';
import { countOfferingsByParishioner } from '@/features/offering/offering.repository';

/** 門徒一覧取得 */
export async function getParishioners(params: ParishionerSearchParams) {
  return findParishioners(params);
}

/** 門徒詳細取得 */
export async function getParishionerById(id: string) {
  const parishioner = await findParishionerById(id);
  if (!parishioner) {
    throw new Error('門徒が見つかりません');
  }
  return parishioner;
}

/** 門徒登録 */
export async function registerParishioner(
  input: CreateParishionerInput,
  templeId: string,
  userId: string
) {
  return createParishioner({
    ...input,
    templeId,
    createdBy: userId,
    updatedBy: userId,
  });
}

/** 門徒更新 */
export async function editParishioner(
  id: string,
  input: UpdateParishionerInput,
  userId: string,
  clientUpdatedAt?: string
) {
  const existing = await getParishionerById(id);
  if (clientUpdatedAt) assertNotStale(existing.updatedAt, clientUpdatedAt);
  return updateParishioner(id, {
    ...input,
    updatedBy: userId,
  });
}

/** 門徒削除（論理削除） */
export async function removeParishioner(id: string, userId: string) {
  await getParishionerById(id); // 存在確認

  // お布施記録（受領済み含む全件）が1件でもあれば削除不可（税務データ保全）
  await ensureNoRelatedOfferings(
    () => countOfferingsByParishioner(id),
    '削除ではなく無効化をご利用ください'
  );

  // 未完了のスケジュールがある場合は削除不可
  const scheduleCount = await countActiveSchedulesByParishioner(id);
  if (scheduleCount > 0) {
    throw new Error(`未完了のスケジュールが${scheduleCount}件あります。先に完了またはキャンセルしてください`);
  }

  return softDeleteParishioner(id, userId);
}

/** 門徒無効化（isActive = false。論理削除ではない） */
export async function deactivateParishionerService(id: string, userId: string) {
  await getParishionerById(id);
  return deactivateParishioner(id, userId);
}

/** 門徒再有効化（isActive = true） */
export async function activateParishionerService(id: string, userId: string) {
  await getParishionerById(id);
  return activateParishioner(id, userId);
}
