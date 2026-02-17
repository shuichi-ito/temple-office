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
  'edit:parishioner',
  'view:schedule',
  'edit:schedule',
  'view:offering',
  'edit:offering',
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
  'edit:parishioner': ['manager', 'staff'],
  'view:schedule': ['manager', 'staff', 'viewer'],
  'edit:schedule': ['manager', 'staff'],
  'view:offering': ['manager', 'staff', 'viewer'],
  'edit:offering': ['manager', 'staff'],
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
export const canEditParishioner = (role: string) =>
  can('edit:parishioner', role);
export const canViewSchedule = (role: string) => can('view:schedule', role);
export const canEditSchedule = (role: string) => can('edit:schedule', role);
export const canViewOffering = (role: string) => can('view:offering', role);
export const canEditOffering = (role: string) => can('edit:offering', role);
export const canManageOfferingType = (role: string) =>
  can('manage:offering-type', role);
export const canCloseFiscalYear = (role: string) =>
  can('close:fiscal-year', role);
export const canManageTemple = (role: string) => can('manage:temple', role);
export const canExecuteBackup = (role: string) =>
  can('execute:backup', role);
export const canRestore = (role: string) => can('restore:backup', role);
