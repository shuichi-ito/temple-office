// 寺院管理 - ビジネスロジック
import type { CreateTempleInput, UpdateTempleInput, TempleSearchParams } from './temple.types';
import {
  findTemples,
  findTempleById,
  createTemple,
  updateTemple,
  softDeleteTemple,
  countActiveParishionersByTemple,
  countActiveUsersByTemple,
} from './temple.repository';

/** 権限チェック: 寺院管理が許可されているか（PRD 4.2 — 管理者のみ） */
export function canManageTemple(role: string): boolean {
  return role === 'manager';
}

/** 寺院一覧取得 */
export async function getTemples(params: TempleSearchParams) {
  return findTemples(params);
}

/** 寺院詳細取得 */
export async function getTempleById(id: string) {
  const temple = await findTempleById(id);
  if (!temple) {
    throw new Error('寺院が見つかりません');
  }
  return temple;
}

/** 寺院登録 */
export async function registerTemple(input: CreateTempleInput, userId: string) {
  return createTemple({
    ...input,
    createdBy: userId,
    updatedBy: userId,
  });
}

/** 寺院更新 */
export async function editTemple(id: string, input: UpdateTempleInput, userId: string) {
  await getTempleById(id); // 存在確認
  return updateTemple(id, {
    ...input,
    updatedBy: userId,
  });
}

/** 寺院削除（論理削除） */
export async function removeTemple(id: string, userId: string) {
  await getTempleById(id); // 存在確認

  // 紐づくデータがある場合は削除不可
  const userCount = await countActiveUsersByTemple(id);
  if (userCount > 0) {
    throw new Error(`この寺院にはユーザーが${userCount}件登録されています。先にユーザーを削除してください`);
  }

  const parishionerCount = await countActiveParishionersByTemple(id);
  if (parishionerCount > 0) {
    throw new Error(`この寺院には門徒が${parishionerCount}件登録されています。先に門徒を削除してください`);
  }

  return softDeleteTemple(id, userId);
}
