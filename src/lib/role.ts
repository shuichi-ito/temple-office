// 役割・権限の一元管理（PRD 6.2 ロールベース権限）

import type { BadgeColor } from '@/components/ui/Badge';

// ────────────────────────────────────────────
// Role 型・定数
// ────────────────────────────────────────────

/** アプリケーションで使用するロール */
export const ROLES = ['manager', 'staff', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

/** ロール表示ラベル */
export const ROLE_LABELS: Record<Role, string> = {
  manager: '管理者',
  staff: 'スタッフ',
  viewer: '閲覧者',
};

/** ロールバッジの CSS クラス */
export const ROLE_BADGE_STYLES: Record<Role, string> = {
  manager: 'bg-blue-100 text-blue-700',
  staff: 'bg-green-100 text-green-700',
  viewer: 'bg-gray-100 text-gray-700',
};

/** ロールバッジの Badge コンポーネント用カラー */
export const ROLE_BADGE_COLORS: Record<Role, BadgeColor> = {
  manager: 'blue',
  staff: 'green',
  viewer: 'gray',
};

// ────────────────────────────────────────────
// Permission Map（権限の唯一の定義）
// ────────────────────────────────────────────

export const PERMISSIONS = [
  'view:users',
  'edit:users',
  'view:parishioner',
  'create:parishioner',
  'edit:parishioner',
  'delete:parishioner',
  'view:deceased',
  'create:deceased',
  'edit:deceased',
  'delete:deceased',
  'view:schedule',
  'edit:schedule',
  'cancel:schedule',
  'complete:schedule',
  'view:offering',
  'create:offering',
  'edit:offering',
  'delete:offering',
  'manage:offering-type',
  'close:fiscal-year',
  'manage:temple',
  'execute:backup',
  'restore:backup',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** どのロールがどの権限を持つかのマッピング */
const PERMISSION_MAP: Record<Permission, readonly Role[]> = {
  'view:users': ['manager'],
  'edit:users': ['manager'],
  'view:parishioner': ['manager', 'staff', 'viewer'],
  'create:parishioner': ['manager', 'staff'],
  'edit:parishioner': ['manager', 'staff'],
  'delete:parishioner': ['manager', 'staff'],
  'view:deceased': ['manager', 'staff', 'viewer'],
  'create:deceased': ['manager', 'staff'],
  'edit:deceased': ['manager', 'staff'],
  'delete:deceased': ['manager', 'staff'],
  'view:schedule': ['manager', 'staff', 'viewer'],
  'edit:schedule': ['manager', 'staff'],
  'cancel:schedule': ['manager', 'staff'],
  'complete:schedule': ['manager', 'staff'],
  'view:offering': ['manager', 'staff', 'viewer'],
  'create:offering': ['manager', 'staff'],
  'edit:offering': ['manager', 'staff'],
  'delete:offering': ['manager', 'staff'],
  'manage:offering-type': ['manager'],
  'close:fiscal-year': ['manager'],
  'manage:temple': ['manager'],
  'execute:backup': ['manager', 'staff'],
  'restore:backup': ['manager'],
};

// ────────────────────────────────────────────
// Core check
// ────────────────────────────────────────────

/** 指定ロールが指定権限を持つかチェック */
export function can(permission: Permission, role: string): boolean {
  return PERMISSION_MAP[permission]?.includes(role as Role) ?? false;
}

// ────────────────────────────────────────────
// PermissionChecker（requireAuth に渡す用）
// permissionKey: UserPermission テーブルのカラム名（カスタム権限チェック用）
// ────────────────────────────────────────────

/** requireAuth に渡す権限チェック関数の型 */
export type PermissionChecker = ((role: string) => boolean) & {
  /** UserPermission テーブルのカラム名（未設定の場合はカスタム権限チェックをスキップ） */
  permissionKey?: string;
};

/** permissionKey 付きの権限チェック関数を生成するヘルパー */
function createChecker(permission: Permission, permissionKey?: string): PermissionChecker {
  const fn: PermissionChecker = (role: string) => can(permission, role);
  if (permissionKey) fn.permissionKey = permissionKey;
  return fn;
}

export const canViewUsers = createChecker('view:users', 'canViewUser');
export const canEditUsers = createChecker('edit:users', 'canEditUser');
export const canViewParishioner = createChecker('view:parishioner', 'canViewParishioner');
export const canCreateParishioner = createChecker('create:parishioner', 'canCreateParishioner');
export const canEditParishioner = createChecker('edit:parishioner', 'canEditParishioner');
export const canDeleteParishioner = createChecker('delete:parishioner', 'canDeleteParishioner');
export const canViewDeceased = createChecker('view:deceased', 'canViewDeceased');
export const canCreateDeceased = createChecker('create:deceased', 'canCreateDeceased');
export const canEditDeceased = createChecker('edit:deceased', 'canEditDeceased');
export const canDeleteDeceased = createChecker('delete:deceased', 'canDeleteDeceased');
export const canViewSchedule = createChecker('view:schedule', 'canViewSchedule');
export const canEditSchedule = createChecker('edit:schedule', 'canEditSchedule');
export const canCancelSchedule = createChecker('cancel:schedule', 'canCancelSchedule');
export const canCompleteSchedule = createChecker('complete:schedule', 'canCompleteSchedule');
export const canViewOffering = createChecker('view:offering', 'canViewOffering');
export const canCreateOffering = createChecker('create:offering', 'canCreateOffering');
export const canEditOffering = createChecker('edit:offering', 'canEditOffering');
export const canDeleteOffering = createChecker('delete:offering', 'canDeleteOffering');
export const canManageOfferingType = createChecker('manage:offering-type', 'canManageOfferingType');
export const canCloseFiscalYear = createChecker('close:fiscal-year', 'canCloseFiscalYear');
export const canManageTemple = createChecker('manage:temple', 'canManageTemple');
// backup/restore は UserPermission カラムがないため permissionKey なし
export const canExecuteBackup = createChecker('execute:backup');
export const canRestore = createChecker('restore:backup');

// ────────────────────────────────────────────
// デフォルト権限（PRD 4.10.3）
// ロールごとの UserPermission 初期値。
// requireAuth のカスタム権限チェックでも参照される:
//   ロールデフォルトが true の権限 → カスタムで制限不可（ロールの最低保証）
//   ロールデフォルトが false の権限 → カスタムで拡張可能
// ────────────────────────────────────────────

export function getDefaultPermissions(role: string): Record<string, boolean> {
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
