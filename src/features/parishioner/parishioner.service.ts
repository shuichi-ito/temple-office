// 門徒管理 - ビジネスロジック
import type { CreateParishionerInput, UpdateParishionerInput, ParishionerSearchParams } from './parishioner.types';
import {
  findParishioners,
  findParishionerById,
  createParishioner,
  updateParishioner,
  softDeleteParishioner,
} from './parishioner.repository';

/** 権限チェック: 門徒の閲覧が許可されているか（PRD 4.3.1 — 全ユーザー） */
export function canViewParishioner(role: string): boolean {
  return ['owner', 'manager', 'staff', 'viewer'].includes(role);
}

/** 権限チェック: 門徒の登録・編集・削除が許可されているか（PRD 4.3.1 — オーナー・管理者・スタッフ） */
export function canEditParishioner(role: string): boolean {
  return ['owner', 'manager', 'staff'].includes(role);
}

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
  userId: string
) {
  await getParishionerById(id); // 存在確認
  return updateParishioner(id, {
    ...input,
    updatedBy: userId,
  });
}

/** 門徒削除（論理削除） */
export async function removeParishioner(id: string, userId: string) {
  await getParishionerById(id); // 存在確認
  return softDeleteParishioner(id, userId);
}
