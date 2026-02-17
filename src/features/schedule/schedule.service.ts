// スケジュール管理 - ビジネスロジック

import prisma from '@/lib/prisma';
import { getFiscalYear } from '@/lib/fiscal-year';
import { findTempleById } from '@/features/temple/temple.repository';
import { findOfferingTypeByName } from '@/features/offering/offering.repository';
import { findFiscalYearClosing } from '@/features/offering/offering.repository';
import { SCHEDULE_TO_OFFERING_TYPE_NAME } from '@/features/offering/offering.types';
import type { NenkaSettingInput } from '../deceased/deceased.types';
import {
  SEVEN_DAYS_TYPES,
  NENKA_YEAR_OFFSETS,
  type GeneratedSchedule,
  type ScheduleSearchParams,
  type ScheduleListItem,
  type ScheduleDetail,
} from './schedule.types';
import {
  createScheduleTemplate,
  createManySchedules,
  findSchedulesByDateRange,
  findScheduleById as findScheduleByIdFromRepo,
  updateSchedule as updateScheduleInRepo,
  softDeleteFutureSchedules,
  findNenkaTemplatesByDeceasedId,
  findMonthlyTemplateByParishionerId,
} from './schedule.repository';

// ─── 権限チェック（PRD: フェーズ1は role ベース） ───

/** スケジュール閲覧権限: 全ロール */
export function canViewSchedule(role: string): boolean {
  return ['manager', 'staff', 'viewer'].includes(role);
}

/** スケジュール編集権限: 管理者 / スタッフ */
export function canEditSchedule(role: string): boolean {
  return ['manager', 'staff'].includes(role);
}

// ─── 日付ユーティリティ ───

/**
 * 月末日補正: 指定日がその月に存在しない場合、月末日を返す
 * 例: adjustDateForMonth(2024, 2, 30) → new Date(2024, 1, 29) = 2月29日（閏年）
 *     adjustDateForMonth(2023, 2, 30) → new Date(2023, 1, 28) = 2月28日
 */
export function adjustDateForMonth(year: number, month: number, day: number): Date {
  // month は 1-based（1=1月）で受け取る
  // Date コンストラクタの month は 0-based
  const lastDayOfMonth = new Date(year, month, 0).getDate(); // month を渡すと前月末日
  const actualDay = Math.min(day, lastDayOfMonth);
  return new Date(year, month - 1, actualDay);
}

/**
 * 日付に日数を加算する
 */
function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// ─── スケジュール生成（純粋な計算関数） ───

/**
 * 七日法要スケジュールを生成（PRD 8.1.3）
 * 命日を1日目として数える: 初七日 = 命日 + 6日, ... 七七日 = 命日 + 48日
 */
export function generateSevenDaysSchedules(deathDate: Date): GeneratedSchedule[] {
  return SEVEN_DAYS_TYPES.map((entry) => ({
    scheduledDate: addDays(deathDate, entry.daysOffset),
    label: entry.label,
    scheduleType: 'sevendays' as const,
    sevenDaysType: entry.type,
  }));
}

/**
 * 百箇日スケジュールを生成（PRD 8.1.3）
 * 命日を1日目として数える: 百箇日 = 命日 + 99日
 */
export function generateHyakkaichiSchedule(deathDate: Date): GeneratedSchedule {
  return {
    scheduledDate: addDays(deathDate, 99),
    label: '百箇日',
    scheduleType: 'hyakkaichi' as const,
  };
}

/**
 * 年回法要スケジュールを生成（PRD 8.1.2）
 * 命日の年 + 加算年数の同月同日
 * 日付エッジケース: 2月29日命日 → 閏年でない年は2月28日
 */
export function generateNenkaSchedules(
  deathDate: Date,
  nenkaSettings: NenkaSettingInput[]
): GeneratedSchedule[] {
  const deathYear = deathDate.getFullYear();
  const deathMonth = deathDate.getMonth() + 1; // 1-based
  const deathDay = deathDate.getDate();

  const results: GeneratedSchedule[] = [];

  for (const ns of nenkaSettings) {
    if (!ns.isEnabled) continue;
    const config = NENKA_YEAR_OFFSETS[ns.nenkaType];
    if (!config) continue;

    const targetYear = deathYear + config.yearsOffset;
    // 月末日補正（2月29日命日 → 閏年でなければ2月28日）
    const scheduledDate = adjustDateForMonth(targetYear, deathMonth, deathDay);

    results.push({
      scheduledDate,
      label: config.label,
      scheduleType: 'nenka',
      nenkaType: ns.nenkaType,
    });
  }

  return results;
}

/**
 * 月参りスケジュールを生成（PRD 4.5.5）
 * startDate の月から years 年分（デフォルト50年）、毎月 day 日のスケジュール
 * day が月の末日を超える場合は月末日に補正
 */
export function generateMonthlySchedules(
  startDate: Date,
  day: number,
  years: number = 50
): GeneratedSchedule[] {
  const startYear = startDate.getFullYear();
  const startMonth = startDate.getMonth() + 1; // 1-based
  const endYear = startYear + years;
  const schedules: GeneratedSchedule[] = [];

  let currentYear = startYear;
  let currentMonth = startMonth;

  while (currentYear < endYear || (currentYear === endYear && currentMonth <= startMonth - 1)) {
    const scheduledDate = adjustDateForMonth(currentYear, currentMonth, day);
    schedules.push({
      scheduledDate,
      label: '月忌',
      scheduleType: 'monthly' as const,
    });

    // 次の月へ
    currentMonth++;
    if (currentMonth > 12) {
      currentMonth = 1;
      currentYear++;
    }

    // 50年分の上限チェック
    if (currentYear > endYear) break;
  }

  return schedules;
}

// ─── スケジュール管理（CRUD — Phase 2-4 で API と接続） ───

/** スケジュール一覧取得 */
export async function getSchedules(params: ScheduleSearchParams): Promise<ScheduleListItem[]> {
  const schedules = await findSchedulesByDateRange(params);
  return schedules.map((s) => ({
    id: s.id,
    scheduledDate: s.scheduledDate,
    scheduledTime: s.scheduledTime,
    label: s.label,
    scheduleType: s.scheduleType,
    isActive: s.isActive,
    isCompleted: s.isCompleted,
    isModified: s.isModified,
    parishioner: s.parishioner
      ? {
          id: s.parishioner.id,
          familyName: s.parishioner.familyName,
          givenName: s.parishioner.givenName,
        }
      : null,
    deceased: s.deceased
      ? {
          id: s.deceased.id,
          secularName: s.deceased.secularName,
          buddhistName: s.deceased.buddhistName,
        }
      : null,
  }));
}

/** スケジュール詳細取得 */
export async function getScheduleById(id: string): Promise<ScheduleDetail> {
  const schedule = await findScheduleByIdFromRepo(id);
  if (!schedule) {
    throw new Error('スケジュールが見つかりません');
  }

  return {
    id: schedule.id,
    templateId: schedule.templateId,
    scheduledDate: schedule.scheduledDate,
    scheduledTime: schedule.scheduledTime,
    label: schedule.label,
    scheduleType: schedule.scheduleType,
    isActive: schedule.isActive,
    isCompleted: schedule.isCompleted,
    completedAt: schedule.completedAt,
    isModified: schedule.isModified,
    offeringId: schedule.offeringId,
    memo: schedule.memo,
    parishioner: schedule.parishioner
      ? {
          id: schedule.parishioner.id,
          familyName: schedule.parishioner.familyName,
          givenName: schedule.parishioner.givenName,
          address: schedule.parishioner.address,
          phoneNumber: schedule.parishioner.phoneNumber,
        }
      : null,
    deceased: schedule.deceased
      ? {
          id: schedule.deceased.id,
          secularName: schedule.deceased.secularName,
          buddhistName: schedule.deceased.buddhistName,
          deathDate: schedule.deceased.deathDate,
          graveAddress: schedule.deceased.graveAddress,
          graveCemeteryName: schedule.deceased.graveCemeteryName,
        }
      : null,
    createdAt: schedule.createdAt,
    updatedAt: schedule.updatedAt,
  };
}

/** スケジュール単一編集（日付・時刻変更 — isModified = true） */
export async function editSchedule(
  id: string,
  scheduledDate: Date,
  scheduledTime: string | null | undefined,
  memo: string | null | undefined,
  userId: string
) {
  const schedule = await findScheduleByIdFromRepo(id);
  if (!schedule) {
    throw new Error('スケジュールが見つかりません');
  }
  if (schedule.isCompleted) {
    throw new Error('完了済みのスケジュールは変更できません');
  }

  // scheduledTime: undefined → 変更なし、null → クリア、string → 設定
  const timeUpdate = scheduledTime === undefined
    ? {}
    : { scheduledTime };

  // memo: undefined → 変更なし、null → クリア、string → 設定
  const memoUpdate = memo === undefined
    ? {}
    : { memo };

  return updateScheduleInRepo(id, {
    scheduledDate,
    ...timeUpdate,
    ...memoUpdate,
    isModified: true,
    updatedBy: userId,
  });
}

/** スケジュールキャンセル（isActive = false） */
export async function cancelSchedule(id: string, userId: string) {
  const schedule = await findScheduleByIdFromRepo(id);
  if (!schedule) {
    throw new Error('スケジュールが見つかりません');
  }
  if (schedule.isCompleted) {
    throw new Error('完了済みのスケジュールはキャンセルできません');
  }

  return updateScheduleInRepo(id, {
    isActive: false,
    updatedBy: userId,
  });
}

/**
 * 月参りスケジュールの一括変更（指定日以降を再生成）
 * PRD 4.5.4: 旧テンプレートの effectiveUntil を設定し、新テンプレートで再生成
 */
export async function rescheduleMonthlyFromDate(
  templateId: string,
  newDay: number,
  effectiveFrom: Date,
  templeId: string,
  parishionerId: string,
  userId: string
) {
  // 1. 旧テンプレートの有効期限を設定
  // 2. 指定日以降の未完了スケジュールを論理削除
  await softDeleteFutureSchedules(templateId, effectiveFrom, userId);

  // 3. 新テンプレート作成
  const newTemplate = await createScheduleTemplate({
    templeId,
    parishionerId,
    scheduleType: 'monthly',
    repeatPattern: 'monthly',
    repeatDay: newDay,
    effectiveFrom,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
  });

  // 4. 新スケジュール生成
  const schedules = generateMonthlySchedules(effectiveFrom, newDay);
  await createManySchedules(
    schedules.map((s) => ({
      templateId: newTemplate.id,
      templeId,
      parishionerId,
      scheduleType: s.scheduleType,
      scheduledDate: s.scheduledDate,
      label: s.label,
      createdBy: userId,
      updatedBy: userId,
    }))
  );

  return newTemplate;
}

// ─── 故人登録時の一括スケジュール生成 ───

/**
 * 故人登録時にスケジュールを一括生成する（PRD 4.4.2, 4.5.5）
 *
 * 生成対象:
 * 1. 七日法要（performSevenDays=true の場合）
 * 2. 百箇日（performHyakkaichi=true の場合）
 * 3. 年回法要（nenkaSettings で isEnabled=true のもの）
 * 4. 月参り（monthlyMemorialDay が設定済みの場合 — 50年分）
 *
 * 注意:
 * - 月参りスケジュールは門徒に紐づく（deceasedId = NULL）
 * - 七日法要・百箇日・年回は故人に紐づく
 */
export async function generateAllSchedulesForDeceased(params: {
  templeId: string;
  parishionerId: string;
  deceasedId: string;
  deathDate: Date;
  performSevenDays: boolean;
  performHyakkaichi: boolean;
  nenkaSettings: NenkaSettingInput[];
  monthlyMemorialDay: number | null;
  monthlyVisitEnabled: boolean;
  userId: string;
}) {
  const {
    templeId,
    parishionerId,
    deceasedId,
    deathDate,
    performSevenDays,
    performHyakkaichi,
    nenkaSettings,
    monthlyMemorialDay,
    monthlyVisitEnabled,
    userId,
  } = params;

  // --- 1. 七日法要 ---
  if (performSevenDays) {
    const sevenDays = generateSevenDaysSchedules(deathDate);
    for (const s of sevenDays) {
      const template = await createScheduleTemplate({
        templeId,
        deceasedId,
        scheduleType: 'sevendays',
        sevenDaysType: s.sevenDaysType,
        effectiveFrom: s.scheduledDate,
        createdBy: userId,
        updatedBy: userId,
      });
      await createManySchedules([{
        templateId: template.id,
        templeId,
        parishionerId,
        deceasedId,
        scheduleType: s.scheduleType,
        scheduledDate: s.scheduledDate,
        label: s.label,
        createdBy: userId,
        updatedBy: userId,
      }]);
    }
  }

  // --- 2. 百箇日 ---
  if (performHyakkaichi) {
    const hyakkaichi = generateHyakkaichiSchedule(deathDate);
    const template = await createScheduleTemplate({
      templeId,
      deceasedId,
      scheduleType: 'hyakkaichi',
      effectiveFrom: hyakkaichi.scheduledDate,
      createdBy: userId,
      updatedBy: userId,
    });
    await createManySchedules([{
      templateId: template.id,
      templeId,
      parishionerId,
      deceasedId,
      scheduleType: hyakkaichi.scheduleType,
      scheduledDate: hyakkaichi.scheduledDate,
      label: hyakkaichi.label,
      createdBy: userId,
      updatedBy: userId,
    }]);
  }

  // --- 3. 年回法要 ---
  const enabledNenka = nenkaSettings.filter((ns) => ns.isEnabled);
  if (enabledNenka.length > 0) {
    const nenkaSchedules = generateNenkaSchedules(deathDate, nenkaSettings);
    for (const s of nenkaSchedules) {
      const template = await createScheduleTemplate({
        templeId,
        deceasedId,
        scheduleType: 'nenka',
        nenkaType: s.nenkaType,
        repeatPattern: 'yearly',
        effectiveFrom: s.scheduledDate,
        createdBy: userId,
        updatedBy: userId,
      });
      await createManySchedules([{
        templateId: template.id,
        templeId,
        parishionerId,
        deceasedId,
        scheduleType: s.scheduleType,
        scheduledDate: s.scheduledDate,
        label: s.label,
        createdBy: userId,
        updatedBy: userId,
      }]);
    }
  }

  // --- 4. 月参り（門徒に紐づく — deceasedId なし） ---
  if (monthlyMemorialDay && monthlyVisitEnabled) {
    const monthlySchedules = generateMonthlySchedules(deathDate, monthlyMemorialDay);
    const template = await createScheduleTemplate({
      templeId,
      parishionerId,
      scheduleType: 'monthly',
      repeatPattern: 'monthly',
      repeatDay: monthlyMemorialDay,
      effectiveFrom: deathDate,
      createdBy: userId,
      updatedBy: userId,
    });
    await createManySchedules(
      monthlySchedules.map((s) => ({
        templateId: template.id,
        templeId,
        parishionerId,
        // 月参りは門徒に紐づく（PRD 4.5.5: deceasedId = NULL）
        scheduleType: s.scheduleType,
        scheduledDate: s.scheduledDate,
        label: s.label,
        createdBy: userId,
        updatedBy: userId,
      }))
    );
  }
}

// ─── スケジュール完了 + お布施記録作成（トランザクション） ───

/**
 * スケジュールを完了し、お布施記録を作成する（PRD 4.5.3）
 *
 * トランザクション内で:
 * 1. 会計年度を計算（scheduledDate + temple の fiscalYearStartMonth）
 * 2. 会計年度が締め済みでないことを確認
 * 3. Offering を作成
 * 4. Schedule を完了済みに更新 + offeringId を紐付け
 */
export async function completeSchedule(params: {
  scheduleId: string;
  templeId: string;
  offeringTypeId?: string;
  amount?: number | null;
  isCollected: boolean;
  memo?: string;
  userId: string;
}) {
  const { scheduleId, templeId, offeringTypeId, amount, isCollected, memo, userId } = params;

  const schedule = await findScheduleByIdFromRepo(scheduleId);
  if (!schedule) {
    throw new Error('スケジュールが見つかりません');
  }
  if (schedule.isCompleted) {
    throw new Error('このスケジュールは既に完了しています');
  }
  if (!schedule.isActive) {
    throw new Error('キャンセル済みのスケジュールは完了できません');
  }

  // 寺院の会計年度開始月を取得
  const temple = await findTempleById(templeId);
  if (!temple) {
    throw new Error('寺院が見つかりません');
  }

  const fiscalYear = getFiscalYear(schedule.scheduledDate, temple.fiscalYearStartMonth);

  // 締め済みチェック
  const closing = await findFiscalYearClosing(templeId, fiscalYear);
  if (closing?.isClosed) {
    throw new Error(`会計年度 ${fiscalYear} は締め済みのため完了できません`);
  }

  // お布施種別の自動推定（指定がない場合）
  let resolvedOfferingTypeId = offeringTypeId;
  if (!resolvedOfferingTypeId) {
    const typeName = SCHEDULE_TO_OFFERING_TYPE_NAME[schedule.scheduleType];
    if (typeName) {
      const offeringType = await findOfferingTypeByName(typeName);
      if (offeringType) {
        resolvedOfferingTypeId = offeringType.id;
      }
    }
  }
  if (!resolvedOfferingTypeId) {
    throw new Error('お布施種別を指定してください');
  }

  // トランザクション: Offering 作成 + Schedule 更新
  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const offering = await tx.offering.create({
      data: {
        templeId,
        parishionerId: schedule.parishionerId ?? '',
        deceasedId: schedule.deceasedId,
        offeringTypeId: resolvedOfferingTypeId,
        amount: isCollected ? amount : null,
        offeringDate: schedule.scheduledDate,
        isCollected,
        collectedAt: isCollected ? now : null,
        fiscalYear,
        memo,
        createdBy: userId,
        updatedBy: userId,
      },
    });

    const updatedSchedule = await tx.schedule.update({
      where: { id: scheduleId },
      data: {
        isCompleted: true,
        completedAt: now,
        offeringId: offering.id,
        updatedBy: userId,
      },
    });

    return { schedule: updatedSchedule, offering };
  });

  return result;
}

// ─── 年回スケジュール再生成（故人編集時） ───

/**
 * 年回スケジュールを再生成する（PRD 4.4.3: 年回設定変更時の動作）
 *
 * 1. effectiveFrom 以降の未完了・年回スケジュールを論理削除
 * 2. 新しい nenkaSettings で年回スケジュールを再生成
 * 3. 完了済みスケジュールは保持される（softDeleteFutureSchedules が除外）
 */
export async function regenerateNenkaSchedules(params: {
  deceasedId: string;
  templeId: string;
  parishionerId: string;
  deathDate: Date;
  nenkaSettings: NenkaSettingInput[];
  effectiveFrom: Date;
  userId: string;
}) {
  const {
    deceasedId, templeId, parishionerId, deathDate,
    nenkaSettings, effectiveFrom, userId,
  } = params;

  // 1. 既存の年回テンプレートを取得し、指定日以降の未完了スケジュールを論理削除
  const existingTemplates = await findNenkaTemplatesByDeceasedId(deceasedId);
  for (const tmpl of existingTemplates) {
    await softDeleteFutureSchedules(tmpl.id, effectiveFrom, userId);
  }

  // 2. 新しい年回スケジュールを生成
  const enabledNenka = nenkaSettings.filter((ns) => ns.isEnabled);
  if (enabledNenka.length === 0) return;

  const nenkaSchedules = generateNenkaSchedules(deathDate, nenkaSettings);

  // effectiveFrom 以降のスケジュールのみ作成（過去分は不要）
  const futureSchedules = nenkaSchedules.filter(
    (s) => s.scheduledDate >= effectiveFrom
  );

  for (const s of futureSchedules) {
    const template = await createScheduleTemplate({
      templeId,
      deceasedId,
      scheduleType: 'nenka',
      nenkaType: s.nenkaType,
      repeatPattern: 'yearly',
      effectiveFrom: s.scheduledDate,
      createdBy: userId,
      updatedBy: userId,
    });
    await createManySchedules([{
      templateId: template.id,
      templeId,
      parishionerId,
      deceasedId,
      scheduleType: s.scheduleType,
      scheduledDate: s.scheduledDate,
      label: s.label,
      createdBy: userId,
      updatedBy: userId,
    }]);
  }
}
