// スケジュール管理 - DB操作（Prismaクエリのみ）
import { getClient } from '@/lib/prisma';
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
  return getClient().scheduleTemplate.create({ data });
}

/** テンプレートの有効期限を更新 */
export async function updateScheduleTemplate(
  id: string,
  data: { effectiveFrom?: Date; effectiveUntil?: Date | null; repeatDay?: number; isActive?: boolean; updatedBy: string }
) {
  return getClient().scheduleTemplate.update({ where: { id }, data });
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
  return getClient().schedule.createMany({ data });
}

/**
 * 日付範囲でスケジュール検索（PRD: 必ず templeId + 日付範囲のフィルタ付き）
 * excludeScheduleType を指定すると、そのタイプを除外して検索する（月参り仮想化用）
 */
export async function findSchedulesByDateRange(
  params: ScheduleSearchParams & { excludeScheduleType?: string }
) {
  // 無効化された門徒の未完了スケジュールは除外（完了済みは実績として表示を維持）
  // 門徒を有効化すれば未完了スケジュールも自動復帰する
  const activeParishionerCondition = {
    OR: [
      { parishioner: { isActive: true } },
      { isCompleted: true },
    ],
  };

  // 無効化された故人の未完了スケジュールは除外（完了済みは実績として表示を維持）
  // 故人を有効化すれば未完了スケジュールも自動復帰する
  // deceasedId が null のスケジュール（月参り等）は対象外
  const activeDeceasedCondition = {
    OR: [
      { deceased: null },
      { deceased: { isActive: true } },
      { isCompleted: true },
    ],
  };

  const where: Record<string, unknown> = {
    templeId: params.templeId,
    scheduledDate: {
      gte: params.from,
      lte: params.to,
    },
    AND: [activeParishionerCondition, activeDeceasedCondition],
  };

  if (params.scheduleType) where.scheduleType = params.scheduleType;
  if (params.excludeScheduleType) where.scheduleType = { not: params.excludeScheduleType };
  if (params.isCompleted !== undefined) where.isCompleted = params.isCompleted;
  if (params.isActive !== undefined) where.isActive = params.isActive;
  if (params.parishionerId) where.parishionerId = params.parishionerId;

  return getClient().schedule.findMany({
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

/** スケジュールをIDで取得（詳細表示用 — リレーション含む）
 * findFirst を使用: $extends の where 自動付与が確実に動作する（CLAUDE.mdルール）
 */
export async function findScheduleById(id: string) {
  return getClient().schedule.findFirst({
    where: { id },
    include: {
      parishioner: {
        select: {
          id: true,
          familyName: true,
          givenName: true,
          address: true,
          phoneNumber: true,
          postalCode: true,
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
      offering: {
        select: {
          id: true,
          amount: true,
          isCollected: true,
          deletedAt: true,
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
  return getClient().schedule.update({ where: { id }, data });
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
  return getClient().schedule.updateMany({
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
  return getClient().scheduleTemplate.findMany({
    where: {
      deceasedId,
      scheduleType: 'nenka',
      deletedAt: null,
    },
  });
}

/** 故人IDに紐づく七日法要テンプレートを取得（同期用） */
export async function findSevenDaysTemplatesByDeceasedId(deceasedId: string) {
  return getClient().scheduleTemplate.findMany({
    where: {
      deceasedId,
      scheduleType: 'sevendays',
      deletedAt: null,
    },
  });
}

/** 故人IDに紐づく百箇日テンプレートを取得（同期用） */
export async function findHyakkaichiTemplatesByDeceasedId(deceasedId: string) {
  return getClient().scheduleTemplate.findMany({
    where: {
      deceasedId,
      scheduleType: 'hyakkaichi',
      deletedAt: null,
    },
  });
}

/**
 * テンプレート配下の未完了スケジュールを論理削除（日付制限なし）
 * 七日法要・百箇日など過去日のスケジュールも対象にする場合に使用
 */
export async function softDeleteUncompletedSchedulesByTemplateId(
  templateId: string,
  deletedBy: string
) {
  const now = new Date();
  return getClient().schedule.updateMany({
    where: {
      templateId,
      isCompleted: false,
      deletedAt: null,
    },
    data: {
      deletedAt: now,
      deletedBy,
    },
  });
}

/**
 * テンプレート配下に有効な（未削除の）スケジュールが存在するか確認
 * 再有効化時にスケジュール再作成が必要かの判定に使用
 */
export async function countNonDeletedSchedulesByTemplateId(templateId: string): Promise<number> {
  return getClient().schedule.count({
    where: {
      templateId,
      deletedAt: null,
    },
  });
}

/**
 * 故人IDに紐づく完了済みスケジュールの儀式種別を取得
 * 編集画面で完了済み項目をグレーアウトするために使用
 */
export async function findCompletedCeremonyTypesByDeceasedId(deceasedId: string) {
  return getClient().schedule.findMany({
    where: {
      deceasedId,
      isCompleted: true,
      deletedAt: null,
      scheduleType: { in: ['nenka', 'sevendays', 'hyakkaichi'] },
    },
    select: {
      scheduleType: true,
      template: {
        select: {
          nenkaType: true,
          sevenDaysType: true,
        },
      },
    },
    distinct: ['templateId'],
  });
}

/** 門徒IDで現在有効な月参りテンプレートを取得（月忌日変更時の再生成用・故人登録時用） */
export async function findMonthlyTemplateByParishionerId(parishionerId: string) {
  return getClient().scheduleTemplate.findFirst({
    where: {
      parishionerId,
      scheduleType: 'monthly',
      isActive: true,
      effectiveUntil: null,
      deletedAt: null,
    },
    orderBy: { effectiveFrom: 'desc' },
  });
}

/**
 * 門徒IDで最新の月参りテンプレートを取得（effectiveUntil の状態を問わない）
 * 月参りOFF→ON時のテンプレート再利用判定に使用
 */
export async function findLatestMonthlyTemplateByParishionerId(parishionerId: string) {
  return getClient().scheduleTemplate.findFirst({
    where: {
      parishionerId,
      scheduleType: 'monthly',
      isActive: true,
      deletedAt: null,
    },
    orderBy: { effectiveFrom: 'desc' },
  });
}

/**
 * 門徒IDで有効な月参りテンプレートを全件取得（月参りOFF時の一括終了用）
 * effectiveUntil が未設定のテンプレートを対象とする
 */
export async function findAllActiveMonthlyTemplatesByParishionerId(parishionerId: string) {
  return getClient().scheduleTemplate.findMany({
    where: {
      parishionerId,
      scheduleType: 'monthly',
      effectiveUntil: null,
      deletedAt: null,
    },
  });
}

/** 門徒IDで直近スケジュール取得（門徒詳細画面用） */
export async function findSchedulesByParishionerId(
  parishionerId: string,
  from: Date,
  limit: number = 10
) {
  return getClient().schedule.findMany({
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

// ─── 月参り仮想化用の新規関数 ───

/** テンプレートをIDで1件取得（門徒情報含む） */
export async function findScheduleTemplateById(id: string) {
  return getClient().scheduleTemplate.findFirst({
    where: { id, deletedAt: null },
    include: {
      parishioner: {
        select: {
          id: true,
          familyName: true,
          givenName: true,
          address: true,
          phoneNumber: true,
          postalCode: true,
        },
      },
    },
  });
}

/**
 * 日付範囲に重なる月参りテンプレートを取得
 * effectiveFrom <= to かつ (effectiveUntil >= from OR effectiveUntil IS NULL) で検索
 * テンプレート自体の isActive でフィルタしない（effectiveUntil で制御するため）
 * 門徒の isActive でもフィルタしない（完了済み月参りを漏らさないため、service層でフィルタする）
 */
export async function findMonthlyTemplatesForRange(
  templeId: string,
  from: Date,
  to: Date,
  parishionerId?: string
) {
  const where: Record<string, unknown> = {
    templeId,
    scheduleType: 'monthly',
    deletedAt: null,
    effectiveFrom: { lte: to },
    OR: [
      { effectiveUntil: null },
      { effectiveUntil: { gte: from } },
    ],
  };
  if (parishionerId) where.parishionerId = parishionerId;

  return getClient().scheduleTemplate.findMany({
    where,
    include: {
      parishioner: {
        select: {
          id: true,
          familyName: true,
          givenName: true,
          address: true,
          phoneNumber: true,
          isActive: true,
        },
      },
    },
    orderBy: { effectiveFrom: 'desc' },
  });
}

/**
 * テンプレートに紐づく月参り実レコード（完了済み＋例外）を取得
 * scheduledDate が範囲内 OR originalDate が範囲内（RESCHEDULED例外の対応）
 */
export async function findMonthlyRecordsByTemplateIds(
  templateIds: string[],
  from: Date,
  to: Date
) {
  if (templateIds.length === 0) return [];

  return getClient().schedule.findMany({
    where: {
      templateId: { in: templateIds },
      scheduleType: 'monthly',
      OR: [
        { scheduledDate: { gte: from, lte: to } },
        { originalDate: { gte: from, lte: to } },
      ],
    },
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

/** 同一テンプレート・同一元日付の例外が既にあるかチェック */
export async function findExceptionByOriginalDate(
  templateId: string,
  originalDate: Date
) {
  return getClient().schedule.findFirst({
    where: {
      templateId,
      originalDate,
      scheduleType: 'monthly',
    },
  });
}

/** 単一スケジュールレコード作成（例外・実体化用） */
export async function createSingleSchedule(data: {
  templateId?: string;
  templeId: string;
  parishionerId?: string;
  deceasedId?: string;
  scheduleType: string;
  scheduledDate: Date;
  scheduledTime?: string | null;
  label: string;
  isActive?: boolean;
  isCompleted?: boolean;
  completedAt?: Date;
  isModified?: boolean;
  exceptionType?: string;
  originalDate?: Date;
  memo?: string | null;
  createdBy: string;
  updatedBy: string;
}) {
  return getClient().schedule.create({ data });
}

/** スケジュールを物理削除する（完了取消で月参りを仮想に戻す用） */
export async function hardDeleteSchedule(id: string) {
  return getClient().schedule.delete({ where: { id } });
}

/**
 * 門徒IDリストから、各門徒の故人の命日情報を取得する
 * 月参り仮想スケジュールの上限計算（最大命日 + 49年）と
 * 祥月命日の月除外に使用
 */
export async function findDeathDatesByParishionerIds(
  parishionerIds: string[]
): Promise<{ parishionerId: string; deathDate: Date }[]> {
  if (parishionerIds.length === 0) return [];

  return getClient().deceased.findMany({
    where: {
      parishionerId: { in: parishionerIds },
      deletedAt: null,
    },
    select: {
      parishionerId: true,
      deathDate: true,
    },
  });
}
