// ユーザー管理 - 型定義・DTO（PRD 4.10）

/** ユーザー一覧レスポンスの1件 */
export type UserListItem = {
  id: string;
  email: string;
  name: string;
  nameKana: string;
  role: string;
  templeId: string;
  templeName: string;
  isActive: boolean;
  lastLoginAt: Date | null;
};

/** ユーザー詳細レスポンス */
export type UserDetail = UserListItem & {
  memo: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** ユーザー登録入力 */
export type CreateUserInput = {
  email: string;
  password: string;
  name: string;
  nameKana: string;
  role: string;
  templeId: string;
  memo?: string;
};

/** ユーザー更新入力（パスワード変更は任意） */
export type UpdateUserInput = {
  email?: string;
  name?: string;
  nameKana?: string;
  role?: string;
  isActive?: boolean;
  memo?: string;
};

/** 権限設定（PRD 4.10.3） */
export type PermissionInput = {
  canViewParishioner: boolean;
  canCreateParishioner: boolean;
  canEditParishioner: boolean;
  canDeleteParishioner: boolean;
  canViewDeceased: boolean;
  canCreateDeceased: boolean;
  canEditDeceased: boolean;
  canDeleteDeceased: boolean;
  canViewSchedule: boolean;
  canEditSchedule: boolean;
  canCancelSchedule: boolean;
  canCompleteSchedule: boolean;
  canViewOffering: boolean;
  canCreateOffering: boolean;
  canEditOffering: boolean;
  canDeleteOffering: boolean;
  canCloseFiscalYear: boolean;
  canManageTemple: boolean;
  canManageOfferingType: boolean;
  canViewUser: boolean;
  canEditUser: boolean;
};

/** 権限レスポンス */
export type UserPermissionDetail = PermissionInput & {
  id: string;
  userId: string;
};
