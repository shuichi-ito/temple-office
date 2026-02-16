// ユーザー管理 - Zodバリデーション（PRD 4.10）
import { z } from 'zod';

/** ユーザー登録スキーマ */
export const createUserSchema = z.object({
  email: z.string().trim().email('有効なメールアドレスを入力してください'),
  password: z.string().min(8, 'パスワードは8文字以上で入力してください'),
  name: z.string().trim().min(1, '名前を入力してください'),
  nameKana: z
    .string()
    .trim()
    .min(1, 'ふりがなを入力してください')
    .regex(/^[\u3040-\u309F\u30FC\s]+$/, 'ふりがなはひらがなで入力してください'),
  role: z.enum(['manager', 'staff', 'viewer'], {
    message: '役割を選択してください',
  }),
  templeId: z.string().uuid('寺院を選択してください'),
  memo: z.string().trim().optional(),
});

export type CreateUserFormData = z.infer<typeof createUserSchema>;

/** ユーザー更新スキーマ */
export const updateUserSchema = z.object({
  name: z.string().trim().min(1, '名前を入力してください').optional(),
  nameKana: z
    .string()
    .trim()
    .min(1, 'ふりがなを入力してください')
    .regex(/^[\u3040-\u309F\u30FC\s]+$/, 'ふりがなはひらがなで入力してください')
    .optional(),
  role: z.enum(['manager', 'staff', 'viewer']).optional(),
  isActive: z.boolean().optional(),
  memo: z.string().trim().optional(),
});

export type UpdateUserFormData = z.infer<typeof updateUserSchema>;

/** 権限設定スキーマ */
export const permissionSchema = z.object({
  canViewParishioner: z.boolean(),
  canEditParishioner: z.boolean(),
  canViewDeceased: z.boolean(),
  canEditDeceased: z.boolean(),
  canViewSchedule: z.boolean(),
  canEditSchedule: z.boolean(),
  canCompleteSchedule: z.boolean(),
  canViewOffering: z.boolean(),
  canEditOffering: z.boolean(),
  canExportOffering: z.boolean(),
  canCloseFiscalYear: z.boolean(),
  canUnlockFiscalYear: z.boolean(),
  canManageTemple: z.boolean(),
  canManageOfferingType: z.boolean(),
  canViewUser: z.boolean(),
  canEditUser: z.boolean(),
  canDeleteUser: z.boolean(),
});

export type PermissionFormData = z.infer<typeof permissionSchema>;
