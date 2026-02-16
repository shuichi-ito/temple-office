// 認証 - ビジネスロジック
import bcrypt from 'bcrypt';
import type { SetupInput, SetupResult } from './auth.types';
import {
  getUserCount,
  findUserByEmail,
  updateLastLoginAt,
  createTempleAndOwner,
} from './auth.repository';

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

  // 寺院 + オーナーを作成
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
