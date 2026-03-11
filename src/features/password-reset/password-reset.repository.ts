// パスワードリセット - DB操作（PRD 4.1.3）
import { getClient } from '@/lib/prisma';
import crypto from 'crypto';

/** リセットトークンを作成（有効期限1時間） */
export async function createResetToken(userId: string) {
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1時間後

  return getClient().passwordResetToken.create({
    data: {
      userId,
      token,
      expiresAt,
    },
  });
}

/** トークンで検索（有効期限・使用済みチェック用） */
export async function findResetToken(token: string) {
  return getClient().passwordResetToken.findUnique({
    where: { token },
    include: { user: true },
  });
}

/** トークンを使用済みにする */
export async function markTokenAsUsed(id: string) {
  return getClient().passwordResetToken.update({
    where: { id },
    data: { isUsed: true },
  });
}

/** ユーザーのパスワードを更新 */
export async function updateUserPassword(userId: string, passwordHash: string) {
  return getClient().user.update({
    where: { id: userId },
    data: { passwordHash },
  });
}

/** アカウントロックをクリア（パスワードリセット成功時） */
export async function clearAccountLock(userId: string) {
  return getClient().user.update({
    where: { id: userId },
    data: { failedLoginAttempts: 0, lockedUntil: null },
  });
}

/** メールアドレスでユーザーを検索（論理削除含めず） */
export async function findUserByEmail(email: string) {
  return getClient().user.findFirst({
    where: { email },
  });
}
