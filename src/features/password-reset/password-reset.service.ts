// パスワードリセット - ビジネスロジック（PRD 4.1.3）
import bcrypt from 'bcrypt';
import { sendEmail } from '@/lib/mailer';
import {
  findUserByEmail,
  createResetToken,
  findResetToken,
  markTokenAsUsed,
  updateUserPassword,
  clearAccountLock,
} from './password-reset.repository';

/** リセット申請（メールアドレスが存在しなくても成功を返す: 情報漏洩防止） */
export async function requestPasswordReset(email: string) {
  const user = await findUserByEmail(email);
  if (!user || !user.isActive) {
    // ユーザーが存在しない or 無効でもエラーにしない（PRD: 情報漏洩防止）
    return;
  }

  const resetToken = await createResetToken(user.id);

  // リセットリンクを送信
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  const resetUrl = `${baseUrl}/reset-password?token=${resetToken.token}`;

  await sendEmail({
    to: user.email,
    subject: '【寺院管理システム】パスワードリセットのご案内',
    html: `
      <p>${user.name} 様</p>
      <p>パスワードリセットのリクエストを受け付けました。</p>
      <p>以下のリンクをクリックして、新しいパスワードを設定してください。</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>このリンクは1時間有効です。</p>
      <p>心当たりがない場合は、このメールを無視してください。</p>
      <hr />
      <p>寺院管理システム</p>
    `,
  });
}

/** パスワードリセット実行 */
export async function resetPassword(token: string, newPassword: string) {
  const resetToken = await findResetToken(token);

  if (!resetToken) {
    throw new Error('無効なトークンです');
  }

  if (resetToken.isUsed) {
    throw new Error('このトークンは既に使用されています');
  }

  if (resetToken.expiresAt < new Date()) {
    throw new Error('トークンの有効期限が切れています');
  }

  // パスワードをハッシュ化して更新
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await updateUserPassword(resetToken.userId, passwordHash);

  // トークンを使用済みにする
  await markTokenAsUsed(resetToken.id);

  // アカウントロックをクリア（ロック中でもパスワードリセットで復旧可能にする）
  await clearAccountLock(resetToken.userId);
}
