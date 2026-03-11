// 開発用テストデータ投入スクリプト
// 実行: npm run seed:dev
// ※ 本番環境では実行しないこと

import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// テスト用パスワード（実行ごとにランダム生成・15文字）
function generateRandomPassword(length = 15): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
const TEST_PASSWORD = generateRandomPassword();

// テスト寺院
const TEST_TEMPLE = {
  name: 'テスト寺院',
  nameKana: 'てすとじいん',
  type: '浄土真宗本願寺派',
  fiscalYearStartMonth: 4,
};

// テストユーザー（全ロール）
const TEST_USERS = [
  {
    email: 'admin@test.local',
    name: 'テスト管理者',
    nameKana: 'てすとかんりしゃ',
    role: 'manager',
  },
  {
    email: 'staff@test.local',
    name: 'テストスタッフ',
    nameKana: 'てすとすたっふ',
    role: 'staff',
  },
  {
    email: 'viewer@test.local',
    name: 'テスト閲覧者',
    nameKana: 'てすとえつらんしゃ',
    role: 'viewer',
  },
];

// ロール別デフォルト権限（user.repository.ts の getDefaultPermissions と同じ定義）
function getDefaultPermissions(role: string): Record<string, boolean> {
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

async function main() {
  console.log('開発用テストデータを投入中...');

  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);

  // 1. テスト寺院を作成（既存なら取得のみ）
  let temple = await prisma.temple.findFirst({
    where: { name: TEST_TEMPLE.name, deletedAt: null },
  });

  if (!temple) {
    temple = await prisma.temple.create({
      data: {
        ...TEST_TEMPLE,
        createdBy: 'seed-dev',
        updatedBy: 'seed-dev',
      },
    });
    console.log(`  寺院を作成: ${temple.name}`);
  } else {
    console.log(`  寺院は既存: ${temple.name}`);
  }

  // 2. テストユーザーを作成/更新
  for (const userData of TEST_USERS) {
    // deletedAt を無視して検索（論理削除済みも含む）
    const existing = await prisma.user.findFirst({
      where: { email: userData.email },
    });

    if (existing) {
      // パスワード・ロック状態をリセット（テスト後のパスワード変更やロックを元に戻す）
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          isActive: true,
          deletedAt: null,
          deletedBy: null,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      console.log(`  ユーザーを更新: ${userData.email} (${userData.role})`);
    } else {
      // User + UserPermission をトランザクションで作成
      await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: userData.email,
            passwordHash,
            name: userData.name,
            nameKana: userData.nameKana,
            role: userData.role,
            templeId: temple!.id,
            createdBy: 'seed-dev',
            updatedBy: 'seed-dev',
          },
        });

        const permissions = getDefaultPermissions(userData.role);
        await tx.userPermission.create({
          data: {
            userId: user.id,
            ...permissions,
            createdBy: 'seed-dev',
            updatedBy: 'seed-dev',
          },
        });
      });
      console.log(`  ユーザーを作成: ${userData.email} (${userData.role})`);
    }
  }

  console.log('開発用テストデータの投入が完了しました');
  console.log('');
  console.log('ログイン情報（パスワードは全ユーザー共通）:');
  console.log(`  パスワード: ${TEST_PASSWORD}`);
  console.log('  管理者: admin@test.local');
  console.log('  スタッフ: staff@test.local');
  console.log('  閲覧者: viewer@test.local');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
