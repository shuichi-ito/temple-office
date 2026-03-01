// 門徒管理 - ビジネスロジック
import { assertNotStale } from '@/lib/optimistic-lock';
import type { CreateParishionerInput, UpdateParishionerInput, ParishionerSearchParams } from './parishioner.types';
import {
  findParishioners,
  findParishionerById,
  createParishioner,
  updateParishioner,
  softDeleteParishioner,
  countActiveSchedulesByParishioner,
  countUncollectedOfferingsByParishioner,
} from './parishioner.repository';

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

  // 未完了のスケジュールがある場合は削除不可
  const scheduleCount = await countActiveSchedulesByParishioner(id);
  if (scheduleCount > 0) {
    throw new Error(`未完了のスケジュールが${scheduleCount}件あります。先に完了またはキャンセルしてください`);
  }

  // 未受領の記録がある場合は削除不可
  const offeringCount = await countUncollectedOfferingsByParishioner(id);
  if (offeringCount > 0) {
    throw new Error(`未受領の記録が${offeringCount}件あります。先に受領処理を完了してください`);
  }

  return softDeleteParishioner(id, userId);
}
