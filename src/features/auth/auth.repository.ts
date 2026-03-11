// 認証 - DB操作（Prismaクエリのみ）
import { getClient, withTransaction } from '@/lib/prisma';

/** ユーザー総数を取得（セットアップ済みかの判定用） */
export async function getUserCount(): Promise<number> {
  return getClient().user.count();
}

/** メールアドレスでユーザーを検索 */
export async function findUserByEmail(email: string) {
  return getClient().user.findFirst({
    where: { email, isActive: true },
    include: { temple: true },
  });
}

/** ユーザーの最終ログイン日時を更新 */
export async function updateLastLoginAt(userId: string) {
  // $extends の論理削除フィルタを通さない直接更新
  return getClient().user.update({
    where: { id: userId },
    data: { lastLoginAt: new Date() },
  });
}

/** ログイン試行用: メールアドレスでユーザーを検索（ロック情報含む） */
export async function findUserForLogin(email: string) {
  return getClient().user.findFirst({
    where: { email },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      name: true,
      role: true,
      templeId: true,
      isActive: true,
      failedLoginAttempts: true,
      lockedUntil: true,
    },
  });
}

/** 失敗カウンターをインクリメント */
export async function incrementFailedAttempts(userId: string) {
  return getClient().user.update({
    where: { id: userId },
    data: { failedLoginAttempts: { increment: 1 } },
  });
}

/** 失敗カウンターをリセット（ログイン成功時） */
export async function resetFailedAttempts(userId: string) {
  return getClient().user.update({
    where: { id: userId },
    data: { failedLoginAttempts: 0, lockedUntil: null },
  });
}

/** アカウントをロック */
export async function lockAccount(userId: string, minutes: number) {
  return getClient().user.update({
    where: { id: userId },
    data: { lockedUntil: new Date(Date.now() + minutes * 60 * 1000) },
  });
}

/** 初期セットアップ: 寺院 + 管理者をトランザクションで作成 */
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
  return withTransaction(async () => {
    const client = getClient();

    // 寺院を作成
    const temple = await client.temple.create({
      data: {
        ...params.temple,
        createdBy: 'system',
        updatedBy: 'system',
      },
    });

    // 管理者ユーザーを作成
    const user = await client.user.create({
      data: {
        email: params.user.email,
        passwordHash: params.user.passwordHash,
        name: params.user.name,
        nameKana: params.user.nameKana,
        role: 'manager',
        templeId: temple.id,
        createdBy: 'system',
        updatedBy: 'system',
      },
    });

    // 初期セットアップの管理者は権限レコードなし＝全権限

    return { userId: user.id, templeId: temple.id };
  });
}
