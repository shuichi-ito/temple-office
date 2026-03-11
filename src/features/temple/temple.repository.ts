// 寺院管理 - DB操作（Prismaクエリのみ）
import { getClient } from '@/lib/prisma';

/** 寺院一覧取得（寺院名で部分一致検索、五十音順） */
export async function findTemples(params: { search?: string }) {
  return getClient().temple.findMany({
    where: params.search
      ? {
          OR: [
            { name: { contains: params.search } },
            { nameKana: { contains: params.search } },
          ],
        }
      : undefined,
    orderBy: { nameKana: 'asc' },
  });
}

/** 寺院をIDで取得 */
export async function findTempleById(id: string) {
  return getClient().temple.findUnique({
    where: { id },
  });
}

/** 寺院を作成 */
export async function createTemple(data: {
  name: string;
  nameKana: string;
  type: string;
  fiscalYearStartMonth: number;
  postalCode?: string;
  address?: string;
  phoneNumber?: string;
  memo?: string;
  createdBy: string;
  updatedBy: string;
}) {
  return getClient().temple.create({ data });
}

/** 寺院を更新 */
export async function updateTemple(
  id: string,
  data: {
    name?: string;
    nameKana?: string;
    type?: string;
    fiscalYearStartMonth?: number;
    postalCode?: string;
    address?: string;
    phoneNumber?: string;
    memo?: string;
    updatedBy: string;
  }
) {
  return getClient().temple.update({
    where: { id },
    data,
  });
}

/** 寺院に紐づく有効な門徒数をカウント（削除制約用） */
export async function countActiveParishionersByTemple(templeId: string) {
  return getClient().parishioner.count({
    where: { templeId },
  });
}

/** 寺院に紐づく有効なユーザー数をカウント（削除制約用） */
export async function countActiveUsersByTemple(templeId: string) {
  return getClient().user.count({
    where: { templeId, isActive: true },
  });
}

/** 寺院を論理削除 */
export async function softDeleteTemple(id: string, deletedBy: string) {
  return getClient().temple.update({
    where: { id },
    data: { deletedAt: new Date(), deletedBy },
  });
}
