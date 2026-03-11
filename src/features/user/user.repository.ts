// ユーザー管理 - DB操作（Prismaクエリのみ）
import { getClient, withTransaction } from '@/lib/prisma';
import { getDefaultPermissions } from '@/lib/role';

/** ユーザー一覧取得（所属寺院名付き） */
export async function findUsers(params: { search?: string } = {}) {
  return getClient().user.findMany({
    where: params.search
      ? {
          OR: [
            { name: { contains: params.search } },
            { nameKana: { contains: params.search } },
          ],
        }
      : undefined,
    include: {
      temple: { select: { id: true, name: true } },
    },
    orderBy: { nameKana: 'asc' },
  });
}

/** ユーザーをIDで取得（詳細表示用） */
export async function findUserById(id: string) {
  return getClient().user.findUnique({
    where: { id },
    include: {
      temple: { select: { id: true, name: true } },
      permission: true,
    },
  });
}

/** メールアドレスでユーザーを検索（重複チェック用） */
export async function findUserByEmail(email: string) {
  return getClient().user.findFirst({
    where: { email },
  });
}

/** ユーザーを作成（権限レコードも同時作成） */
export async function createUser(data: {
  email: string;
  passwordHash: string;
  name: string;
  nameKana: string;
  role: string;
  templeId: string;
  memo?: string;
  createdBy: string;
  updatedBy: string;
}) {
  return withTransaction(async () => {
    const client = getClient();
    const user = await client.user.create({ data });

    // 権限レコードを作成（デフォルト値は role に応じて設定）
    const defaults = getDefaultPermissions(data.role);
    await client.userPermission.create({
      data: {
        userId: user.id,
        ...defaults,
        createdBy: data.createdBy,
        updatedBy: data.updatedBy,
      },
    });

    return user;
  });
}

/** ユーザーを更新 */
export async function updateUser(
  id: string,
  data: {
    email?: string;
    name?: string;
    nameKana?: string;
    role?: string;
    isActive?: boolean;
    memo?: string;
    updatedBy: string;
  }
) {
  return getClient().user.update({ where: { id }, data });
}

/** ユーザーを論理削除 */
export async function softDeleteUser(id: string, deletedBy: string) {
  return getClient().user.update({
    where: { id },
    data: {
      deletedAt: new Date(),
      deletedBy,
      isActive: false,
    },
  });
}

/** 権限を更新（upsert） */
export async function upsertPermission(
  userId: string,
  data: Record<string, boolean>,
  updatedBy: string
) {
  return getClient().userPermission.upsert({
    where: { userId },
    create: {
      userId,
      ...data,
      createdBy: updatedBy,
      updatedBy,
    },
    update: {
      ...data,
      updatedBy,
    },
  });
}

/** 権限を取得 */
export async function findPermission(userId: string) {
  return getClient().userPermission.findUnique({
    where: { userId },
  });
}

/** 同一寺院の有効な管理者数をカウント（削除制約用） */
export async function countActiveManagersByTemple(templeId: string) {
  return getClient().user.count({
    where: { templeId, role: 'manager', isActive: true },
  });
}
