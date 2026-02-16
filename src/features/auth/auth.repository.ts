// 認証 - DB操作（Prismaクエリのみ）
import prisma from '@/lib/prisma';

/** ユーザー総数を取得（セットアップ済みかの判定用） */
export async function getUserCount(): Promise<number> {
  return prisma.user.count();
}

/** メールアドレスでユーザーを検索 */
export async function findUserByEmail(email: string) {
  return prisma.user.findFirst({
    where: { email, isActive: true },
    include: { temple: true },
  });
}

/** ユーザーの最終ログイン日時を更新 */
export async function updateLastLoginAt(userId: string) {
  // $extends の論理削除フィルタを通さない直接更新
  return prisma.user.update({
    where: { id: userId },
    data: { lastLoginAt: new Date() },
  });
}

/** 初期セットアップ: 寺院 + オーナーをトランザクションで作成 */
export async function createTempleAndOwner(params: {
  temple: {
    name: string;
    nameKana: string;
    type: string;
    fiscalYearStartMonth: number;
    postalCode?: string;
    address?: string;
    phoneNumber?: string;
  };
  user: {
    email: string;
    passwordHash: string;
    name: string;
    nameKana: string;
  };
}) {
  return prisma.$transaction(async (tx) => {
    // 寺院を作成
    const temple = await tx.temple.create({
      data: {
        ...params.temple,
        createdBy: 'system',
        updatedBy: 'system',
      },
    });

    // オーナーユーザーを作成
    const user = await tx.user.create({
      data: {
        email: params.user.email,
        passwordHash: params.user.passwordHash,
        name: params.user.name,
        nameKana: params.user.nameKana,
        role: 'owner',
        templeId: temple.id,
        createdBy: 'system',
        updatedBy: 'system',
      },
    });

    // オーナーは全権限のため UserPermission は作成しない（PRD 4.10.3）

    return { userId: user.id, templeId: temple.id };
  });
}
