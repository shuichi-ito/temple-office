// スケジュール管理 - DB操作（Prismaクエリのみ）
import prisma from '@/lib/prisma';
import type { ScheduleSearchParams } from './schedule.types';

// ─── ScheduleTemplate ───

/** スケジュールテンプレート作成 */
export async function createScheduleTemplate(data: {
  templeId: string;
  parishionerId?: string;
  deceasedId?: string;
  scheduleType: string;
  repeatPattern?: string;
  repeatDay?: number;
  nenkaType?: string;
  sevenDaysType?: string;
  effectiveFrom: Date;
  effectiveUntil?: Date;
  isActive?: boolean;
  memo?: string;
  createdBy: string;
  updatedBy: string;
}) {
  return prisma.scheduleTemplate.create({ data });
}

/** テンプレートの有効期限を更新 */
export async function updateScheduleTemplate(
  id: string,
  data: { effectiveUntil?: Date; isActive?: boolean; updatedBy: string }
) {
  return prisma.scheduleTemplate.update({ where: { id }, data });
}

// ─── Schedule ───

/** スケジュールをバルク作成 */
export async function createManySchedules(
  data: {
    templateId?: string;
    templeId: string;
    parishionerId?: string;
    deceasedId?: string;
    scheduleType: string;
    scheduledDate: Date;
    label: string;
    memo?: string;
    createdBy: string;
    updatedBy: string;
  }[]
) {
  // createMany は select/include をサポートしないが、バルク挿入に最適
  return prisma.schedule.createMany({ data });
}

/**
 * 日付範囲でスケジュール検索（PRD: 必ず templeId + 日付範囲のフィルタ付き）
 * 50年分の全件取得を防止するため、from / to は必須
 */
export async function findSchedulesByDateRange(params: ScheduleSearchParams) {
  const where: Record<string, unknown> = {
    templeId: params.templeId,
    scheduledDate: {
      gte: params.from,
      lte: params.to,
    },
  };

  if (params.scheduleType) where.scheduleType = params.scheduleType;
  if (params.isCompleted !== undefined) where.isCompleted = params.isCompleted;
  if (params.isActive !== undefined) where.isActive = params.isActive;
  if (params.parishionerId) where.parishionerId = params.parishionerId;

  return prisma.schedule.findMany({
    where,
    include: {
      parishioner: {
        select: { id: true, familyName: true, givenName: true },
      },
      deceased: {
        select: { id: true, secularName: true, buddhistName: true },
      },
    },
    orderBy: { scheduledDate: 'asc' },
  });
}

/** スケジュールをIDで取得（詳細表示用 — リレーション含む） */
export async function findScheduleById(id: string) {
  return prisma.schedule.findUnique({
    where: { id },
    include: {
      parishioner: {
        select: {
          id: true,
          familyName: true,
          givenName: true,
          address: true,
          phoneNumber: true,
        },
      },
      deceased: {
        select: {
          id: true,
          secularName: true,
          buddhistName: true,
          deathDate: true,
          graveAddress: true,
          graveCemeteryName: true,
        },
      },
    },
  });
}

/** スケジュールを更新 */
export async function updateSchedule(
  id: string,
  data: {
    scheduledDate?: Date;
    scheduledTime?: string | null;
    isActive?: boolean;
    isCompleted?: boolean;
    completedAt?: Date;
    isModified?: boolean;
    offeringId?: string;
    memo?: string | null;
    updatedBy: string;
  }
) {
  return prisma.schedule.update({ where: { id }, data });
}

/**
 * 指定テンプレート・指定日以降の未完了スケジュールを論理削除
 * PRD: 過去の未完了スケジュールは削除しない、完了済みも保持
 */
export async function softDeleteFutureSchedules(
  templateId: string,
  fromDate: Date,
  deletedBy: string
) {
  const now = new Date();
  return prisma.schedule.updateMany({
    where: {
      templateId,
      scheduledDate: { gte: fromDate },
      isCompleted: false,
      deletedAt: null,
    },
    data: {
      deletedAt: now,
      deletedBy,
    },
  });
}

/** 故人IDに紐づく年回テンプレートを取得（再生成判定用） */
export async function findNenkaTemplatesByDeceasedId(deceasedId: string) {
  return prisma.scheduleTemplate.findMany({
    where: {
      deceasedId,
      scheduleType: 'nenka',
      deletedAt: null,
    },
  });
}

/** 門徒IDで有効な月参りテンプレートを取得（月忌日変更時の再生成用） */
export async function findMonthlyTemplateByParishionerId(parishionerId: string) {
  return prisma.scheduleTemplate.findFirst({
    where: {
      parishionerId,
      scheduleType: 'monthly',
      isActive: true,
      deletedAt: null,
    },
    orderBy: { effectiveFrom: 'desc' },
  });
}

/** 門徒IDで直近スケジュール取得（門徒詳細画面用） */
export async function findSchedulesByParishionerId(
  parishionerId: string,
  from: Date,
  limit: number = 10
) {
  return prisma.schedule.findMany({
    where: {
      parishionerId,
      scheduledDate: { gte: from },
      isActive: true,
    },
    include: {
      deceased: {
        select: { id: true, secularName: true, buddhistName: true },
      },
    },
    orderBy: { scheduledDate: 'asc' },
    take: limit,
  });
}
