// ユーザー管理 - DB操作（Prismaクエリのみ）
import prisma from '@/lib/prisma';

/** ユーザー一覧取得（所属寺院名付き） */
export async function findUsers(params: { search?: string } = {}) {
  return prisma.user.findMany({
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
  return prisma.user.findUnique({
    where: { id },
    include: {
      temple: { select: { id: true, name: true } },
      permission: true,
    },
  });
}

/** メールアドレスでユーザーを検索（重複チェック用） */
export async function findUserByEmail(email: string) {
  return prisma.user.findFirst({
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
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data });

    // 権限レコードを作成（デフォルト値は role に応じて設定）
    const defaults = getDefaultPermissions(data.role);
    await tx.userPermission.create({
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
  return prisma.user.update({ where: { id }, data });
}

/** ユーザーを論理削除 */
export async function softDeleteUser(id: string, deletedBy: string) {
  return prisma.user.update({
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
  return prisma.userPermission.upsert({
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
  return prisma.userPermission.findUnique({
    where: { userId },
  });
}

/** 同一寺院の有効な管理者数をカウント（削除制約用） */
export async function countActiveManagersByTemple(templeId: string) {
  return prisma.user.count({
    where: { templeId, role: 'manager', isActive: true },
  });
}

// ─── デフォルト権限（PRD 4.10.3） ───

/** 役割ごとのデフォルト権限 */
function getDefaultPermissions(role: string): Record<string, boolean> {
  switch (role) {
    case 'manager':
      return {
        canViewParishioner: true, canCreateParishioner: true, canEditParishioner: true, canDeleteParishioner: true,
        canViewDeceased: true, canCreateDeceased: true, canEditDeceased: true, canDeleteDeceased: true,
        canViewSchedule: true, canEditSchedule: true, canCancelSchedule: true, canCompleteSchedule: true,
        canViewOffering: true, canCreateOffering: true, canEditOffering: true, canDeleteOffering: true,
        canCloseFiscalYear: true,
        canManageTemple: true, canManageOfferingType: true,
        canViewUser: true, canEditUser: true,
      };
    case 'staff':
      return {
        canViewParishioner: true, canCreateParishioner: true, canEditParishioner: true, canDeleteParishioner: true,
        canViewDeceased: true, canCreateDeceased: true, canEditDeceased: true, canDeleteDeceased: true,
        canViewSchedule: true, canEditSchedule: true, canCancelSchedule: true, canCompleteSchedule: true,
        canViewOffering: true, canCreateOffering: true, canEditOffering: true, canDeleteOffering: true,
        canCloseFiscalYear: false,
        canManageTemple: false, canManageOfferingType: false,
        canViewUser: false, canEditUser: false,
      };
    case 'viewer':
    default:
      return {
        canViewParishioner: true, canCreateParishioner: false, canEditParishioner: false, canDeleteParishioner: false,
        canViewDeceased: true, canCreateDeceased: false, canEditDeceased: false, canDeleteDeceased: false,
        canViewSchedule: true, canEditSchedule: false, canCancelSchedule: false, canCompleteSchedule: false,
        canViewOffering: true, canCreateOffering: false, canEditOffering: false, canDeleteOffering: false,
        canCloseFiscalYear: false,
        canManageTemple: false, canManageOfferingType: false,
        canViewUser: false, canEditUser: false,
      };
  }
}
