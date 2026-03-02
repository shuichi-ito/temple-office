// 故人管理 - DB操作（Prismaクエリのみ）
import prisma from '@/lib/prisma';
import type { NenkaSettingInput } from './deceased.types';

/** 門徒に紐づく故人一覧取得（命日順） */
export async function findDeceasedByParishionerId(parishionerId: string) {
  return prisma.deceased.findMany({
    where: { parishionerId },
    orderBy: { deathDate: 'asc' },
  });
}

/** 故人をIDで取得（年回設定を含む） */
export async function findDeceasedById(id: string) {
  return prisma.deceased.findFirst({
    where: { id },
    include: {
      nenkaSettings: {
        where: { deletedAt: null },
        orderBy: { nenkaType: 'asc' },
      },
    },
  });
}

/** 故人を作成（年回設定もネストで同時作成） */
export async function createDeceased(data: {
  parishionerId: string;
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  deathDate: Date;
  gender: string;
  birthDate?: Date;
  gravePostalCode?: string;
  graveAddress?: string;
  graveCemeteryName?: string;
  performShonichi?: boolean;
  performFutananoka?: boolean;
  performMinanoka?: boolean;
  performYonanoka?: boolean;
  performItsunanoka?: boolean;
  performMunanoka?: boolean;
  performNanananoka?: boolean;
  performHyakkaichi?: boolean;
  memo?: string;
  nenkaSettings?: NenkaSettingInput[];
  createdBy: string;
  updatedBy: string;
}) {
  const { nenkaSettings, ...deceasedData } = data;

  return prisma.deceased.create({
    data: {
      ...deceasedData,
      nenkaSettings: nenkaSettings && nenkaSettings.length > 0
        ? {
            create: nenkaSettings.map((ns) => ({
              nenkaType: ns.nenkaType,
              isEnabled: ns.isEnabled,
              createdBy: data.createdBy,
              updatedBy: data.updatedBy,
            })),
          }
        : undefined,
    },
    include: {
      nenkaSettings: {
        where: { deletedAt: null },
      },
    },
  });
}

/** 故人を更新（年回設定は upsert） */
export async function updateDeceased(
  id: string,
  data: {
    secularName?: string;
    secularNameKana?: string;
    buddhistName?: string;
    deathDate?: Date;
    gender?: string;
    birthDate?: Date;
    gravePostalCode?: string;
    graveAddress?: string;
    graveCemeteryName?: string;
    performShonichi?: boolean;
    performFutananoka?: boolean;
    performMinanoka?: boolean;
    performYonanoka?: boolean;
    performItsunanoka?: boolean;
    performMunanoka?: boolean;
    performNanananoka?: boolean;
    performHyakkaichi?: boolean;
    memo?: string;
    nenkaSettings?: NenkaSettingInput[];
    updatedBy: string;
  }
) {
  const { nenkaSettings, ...deceasedData } = data;

  // 故人データ更新
  const updated = await prisma.deceased.update({
    where: { id },
    data: deceasedData,
  });

  // 年回設定の更新（指定されている場合のみ）
  if (nenkaSettings) {
    for (const ns of nenkaSettings) {
      await prisma.nenkaSettings.upsert({
        where: {
          deceasedId_nenkaType: {
            deceasedId: id,
            nenkaType: ns.nenkaType,
          },
        },
        create: {
          deceasedId: id,
          nenkaType: ns.nenkaType,
          isEnabled: ns.isEnabled,
          createdBy: data.updatedBy,
          updatedBy: data.updatedBy,
        },
        update: {
          isEnabled: ns.isEnabled,
          updatedBy: data.updatedBy,
          deletedAt: null, // 論理削除されていたら復活
          deletedBy: null,
        },
      });
    }
  }

  // 更新後のデータを返す
  return prisma.deceased.findFirst({
    where: { id },
    include: {
      nenkaSettings: {
        where: { deletedAt: null },
      },
    },
  });
}

/**
 * 故人を論理削除（PRD 4.4.4）
 * NenkaSettings・ScheduleTemplate・未完了Schedule も連鎖して論理削除
 * トランザクションで同時に実行
 */
export async function softDeleteDeceased(id: string, deletedBy: string) {
  const now = new Date();

  return prisma.$transaction([
    // NenkaSettings の論理削除
    prisma.nenkaSettings.updateMany({
      where: { deceasedId: id, deletedAt: null },
      data: { deletedAt: now, deletedBy },
    }),
    // ScheduleTemplate の論理削除（七日法要・百箇日・年回のテンプレート）
    prisma.scheduleTemplate.updateMany({
      where: { deceasedId: id, deletedAt: null },
      data: { deletedAt: now, deletedBy },
    }),
    // 未完了 Schedule の論理削除（完了済みは保持）
    prisma.schedule.updateMany({
      where: { deceasedId: id, isCompleted: false, deletedAt: null },
      data: { deletedAt: now, deletedBy },
    }),
    // Deceased の論理削除
    prisma.deceased.update({
      where: { id },
      data: { deletedAt: now, deletedBy },
    }),
  ]);
}
