// ユーザー管理 - ビジネスロジック（PRD 4.10）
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
} from './user.repository';

// ─── 権限チェック ───

/** ユーザー一覧閲覧権限: owner / manager（PRD 4.10.1） */
export function canViewUsers(role: string): boolean {
  return role === 'owner' || role === 'manager';
}

/** ユーザー編集権限: owner のみ（PRD 4.10.2） */
export function canEditUsers(role: string): boolean {
  return role === 'owner';
}

// ─── ユーザー CRUD ───

/** ユーザー一覧取得 */
export async function getUsers(templeId: string): Promise<UserListItem[]> {
  const users = await findUsers(templeId);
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
  currentUserId: string
) {
  const user = await findUserByIdFromRepo(id);
  if (!user) {
    throw new Error('ユーザーが見つかりません');
  }

  // 自分自身の役割は変更不可
  if (id === currentUserId && input.role && input.role !== user.role) {
    throw new Error('自分自身の役割は変更できません');
  }

  return updateUserInRepo(id, {
    ...input,
    updatedBy: currentUserId,
  });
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

  return softDeleteUser(id, currentUserId);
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

  // オーナーの権限は変更不可
  if (user.role === 'owner') {
    throw new Error('オーナーの権限は変更できません');
  }

  return upsertPermission(userId, input as unknown as Record<string, boolean>, updatedBy);
}
