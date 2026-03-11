// ユーザー管理 - ビジネスロジック（PRD 4.10）
import { assertNotStale } from '@/lib/optimistic-lock';
import bcrypt from 'bcrypt';
import type {
  UserListItem,
  UserDetail,
  CreateUserInput,
  UpdateUserInput,
  PermissionInput,
} from './user.types';
import {
  findUsers,
  findUserById as findUserByIdFromRepo,
  findUserByEmail,
  createUser,
  updateUser as updateUserInRepo,
  softDeleteUser,
  upsertPermission,
  findPermission,
  countActiveManagersByTemple,
} from './user.repository';
import { updateUserPassword } from '@/features/password-reset/password-reset.repository';

// ─── ユーザー CRUD ───

/** ユーザー一覧取得 */
export async function getUsers(params: { search?: string } = {}): Promise<UserListItem[]> {
  const users = await findUsers(params);
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    nameKana: u.nameKana,
    role: u.role,
    templeId: u.templeId,
    templeName: u.temple.name,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
  }));
}

/** ユーザー詳細取得 */
export async function getUserById(id: string): Promise<UserDetail> {
  const user = await findUserByIdFromRepo(id);
  if (!user) {
    throw new Error('ユーザーが見つかりません');
  }
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    nameKana: user.nameKana,
    role: user.role,
    templeId: user.templeId,
    templeName: user.temple.name,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    memo: user.memo,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/** ユーザー登録（PRD 4.10.2） */
export async function registerUser(input: CreateUserInput, createdBy: string) {
  // メールアドレス重複チェック
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new Error('このメールアドレスは既に登録されています');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  return createUser({
    email: input.email,
    passwordHash,
    name: input.name,
    nameKana: input.nameKana,
    role: input.role,
    templeId: input.templeId,
    memo: input.memo,
    createdBy,
    updatedBy: createdBy,
  });
}

/** ユーザー更新（PRD 4.10.4） */
export async function editUser(
  id: string,
  input: UpdateUserInput,
  currentUserId: string,
  clientUpdatedAt?: string
) {
  const user = await findUserByIdFromRepo(id);
  if (!user) {
    throw new Error('ユーザーが見つかりません');
  }
  if (clientUpdatedAt) assertNotStale(user.updatedAt, clientUpdatedAt);

  // 自分自身の役割は変更不可
  if (id === currentUserId && input.role && input.role !== user.role) {
    throw new Error('自分自身の役割は変更できません');
  }

  // 自分自身の無効化は不可
  if (id === currentUserId && input.isActive === false) {
    throw new Error('自分自身を無効化することはできません');
  }

  // 最後の管理者の無効化は不可
  if (input.isActive === false && user.role === 'manager') {
    const managerCount = await countActiveManagersByTemple(user.templeId);
    if (managerCount <= 1) {
      throw new Error('最後の管理者を無効化することはできません');
    }
  }

  // メールアドレス変更時の重複チェック
  if (input.email && input.email !== user.email) {
    const existing = await findUserByEmail(input.email);
    if (existing) {
      throw new Error('このメールアドレスは使用できません');
    }
  }

  const updated = await updateUserInRepo(id, {
    ...input,
    updatedBy: currentUserId,
  });

  return updated;
}

/** ユーザー論理削除（PRD 4.10.4） */
export async function removeUser(
  id: string,
  currentUserId: string
) {
  if (id === currentUserId) {
    throw new Error('自分自身は削除できません');
  }

  const user = await findUserByIdFromRepo(id);
  if (!user) {
    throw new Error('ユーザーが見つかりません');
  }

  // 最後の管理者は削除不可
  if (user.role === 'manager') {
    const managerCount = await countActiveManagersByTemple(user.templeId);
    if (managerCount <= 1) {
      throw new Error('最後の管理者は削除できません');
    }
  }

  return softDeleteUser(id, currentUserId);
}

/** パスワード変更（本人のみ） */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
) {
  const user = await findUserByIdFromRepo(userId);
  if (!user) {
    throw new Error('ユーザーが見つかりません');
  }

  // 現在のパスワードを検証
  const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isValid) {
    throw new Error('現在のパスワードが正しくありません');
  }

  // 新しいパスワードをハッシュ化して更新
  const passwordHash = await bcrypt.hash(newPassword, 10);
  return updateUserPassword(userId, passwordHash);
}

// ─── 権限管理 ───

/** 権限取得 */
export async function getUserPermission(userId: string) {
  return findPermission(userId);
}

/** 権限更新（PRD 4.10.3） */
export async function updateUserPermission(
  userId: string,
  input: PermissionInput,
  updatedBy: string
) {
  const user = await findUserByIdFromRepo(userId);
  if (!user) {
    throw new Error('ユーザーが見つかりません');
  }

  return upsertPermission(userId, input as unknown as Record<string, boolean>, updatedBy);
}
