// 役割・権限の一元管理（PRD 6.2 ロールベース権限）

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
// 後方互換ラッパー（requireAuth に渡す用）
// 署名: (role: string) => boolean
// ────────────────────────────────────────────

export const canViewUsers = (role: string) => can('view:users', role);
export const canEditUsers = (role: string) => can('edit:users', role);
export const canViewParishioner = (role: string) =>
  can('view:parishioner', role);
export const canCreateParishioner = (role: string) =>
  can('create:parishioner', role);
export const canEditParishioner = (role: string) =>
  can('edit:parishioner', role);
export const canDeleteParishioner = (role: string) =>
  can('delete:parishioner', role);
export const canViewDeceased = (role: string) => can('view:deceased', role);
export const canCreateDeceased = (role: string) => can('create:deceased', role);
export const canEditDeceased = (role: string) => can('edit:deceased', role);
export const canDeleteDeceased = (role: string) => can('delete:deceased', role);
export const canViewSchedule = (role: string) => can('view:schedule', role);
export const canEditSchedule = (role: string) => can('edit:schedule', role);
export const canCancelSchedule = (role: string) => can('cancel:schedule', role);
export const canCompleteSchedule = (role: string) =>
  can('complete:schedule', role);
export const canViewOffering = (role: string) => can('view:offering', role);
export const canCreateOffering = (role: string) =>
  can('create:offering', role);
export const canEditOffering = (role: string) => can('edit:offering', role);
export const canDeleteOffering = (role: string) =>
  can('delete:offering', role);
export const canManageOfferingType = (role: string) =>
  can('manage:offering-type', role);
export const canCloseFiscalYear = (role: string) =>
  can('close:fiscal-year', role);
export const canManageTemple = (role: string) => can('manage:temple', role);
export const canExecuteBackup = (role: string) =>
  can('execute:backup', role);
export const canRestore = (role: string) => can('restore:backup', role);
