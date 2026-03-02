// 認証 - ビジネスロジック
import bcrypt from 'bcrypt';
import type { SetupInput, SetupResult } from './auth.types';
import {
  getUserCount,
  findUserByEmail,
  findUserForLogin,
  updateLastLoginAt,
  createTempleAndOwner,
  incrementFailedAttempts,
  resetFailedAttempts,
  lockAccount,
} from './auth.repository';

// アカウントロック設定
const MAX_FAILED_ATTEMPTS = 10;
const LOCK_DURATION_MINUTES = 10;

/** セットアップ済みかどうか（ユーザーが1件以上存在するか） */
export async function isSetupComplete(): Promise<boolean> {
  const count = await getUserCount();
  return count > 0;
}

/** 初期セットアップ実行 */
export async function performSetup(input: SetupInput): Promise<SetupResult> {
  // ユーザーが既に存在する場合はエラー
  const alreadySetup = await isSetupComplete();
  if (alreadySetup) {
    throw new Error('セットアップは既に完了しています');
  }

  // セットアップコードの検証
  if (input.setupCode !== process.env.SETUP_CODE) {
    throw new Error('セットアップコードが正しくありません');
  }

  // パスワードをハッシュ化
  const passwordHash = await bcrypt.hash(input.password, 10);

  // 寺院 + 管理者を作成
  const result = await createTempleAndOwner({
    temple: {
      name: input.templeName,
      nameKana: input.templeNameKana,
      type: input.templeType,
      fiscalYearStartMonth: input.fiscalYearStartMonth,
      postalCode: input.postalCode,
      address: input.address,
      phoneNumber: input.phoneNumber,
    },
    user: {
      email: input.email,
      passwordHash,
      name: input.name,
      nameKana: input.nameKana,
    },
  });

  return result;
}

/** ログイン試行結果の型 */
export type LoginAttemptResult =
  | { type: 'success'; user: { id: string; email: string; name: string; role: string; templeId: string } }
  | { type: 'locked'; lockedUntil: Date }
  | { type: 'failed' };

/** ログイン試行（ロックアウト判定 + 失敗カウント付き） */
export async function attemptLogin(email: string, password: string): Promise<LoginAttemptResult> {
  const user = await findUserForLogin(email);

  // ユーザーが存在しない場合（情報漏洩防止のため generic エラー）
  if (!user) {
    return { type: 'failed' };
  }

  // 無効化されたアカウント
  if (!user.isActive) {
    return { type: 'failed' };
  }

  // アカウントロック中かチェック
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { type: 'locked', lockedUntil: user.lockedUntil };
  }

  // ロック期限切れ → カウンターをリセット（再び10回の猶予を与える）
  if (user.lockedUntil && user.lockedUntil <= new Date()) {
    await resetFailedAttempts(user.id);
    user.failedLoginAttempts = 0;
  }

  // パスワード照合
  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    // 失敗カウンターをインクリメント
    const newCount = user.failedLoginAttempts + 1;
    await incrementFailedAttempts(user.id);

    // 閾値に達したらロック
    if (newCount >= MAX_FAILED_ATTEMPTS) {
      await lockAccount(user.id, LOCK_DURATION_MINUTES);
    }

    return { type: 'failed' };
  }

  // 成功: カウンターリセット + 最終ログイン日時更新
  await resetFailedAttempts(user.id);
  await updateLastLoginAt(user.id);

  return {
    type: 'success',
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      templeId: user.templeId,
    },
  };
}

/** ログイン認証（Auth.js の authorize から呼ばれる） */
export async function authenticateUser(email: string, password: string) {
  const user = await findUserByEmail(email);
  if (!user) {
    return null;
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return null;
  }

  // 最終ログイン日時を更新
  await updateLastLoginAt(user.id);

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    templeId: user.templeId,
  };
}
