// スケジュール管理 - ビジネスロジック

import { assertNotStale } from '@/lib/optimistic-lock';
import { getClient, withTransaction } from '@/lib/prisma';
import { getFiscalYear } from '@/lib/fiscal-year';
import { findTempleById } from '@/features/temple/temple.repository';
import { findOfferingTypeByName } from '@/features/offering/offering.repository';
import { findFiscalYearClosing } from '@/features/offering/offering.repository';
import { SCHEDULE_TO_OFFERING_TYPE_NAME } from '@/features/offering/offering.types';
import type { NenkaType } from '../deceased/deceased.types';
import {
  SEVEN_DAYS_TYPES,
  NENKA_YEAR_OFFSETS,
  type SevenDaysType,
  type GeneratedSchedule,
  type ScheduleSearchParams,
  type ScheduleListItem,
  type ScheduleDetail,
  type VirtualSchedule,
} from './schedule.types';
import {
  createScheduleTemplate,
  updateScheduleTemplate,
  createManySchedules,
  findSchedulesByDateRange,
  findScheduleById as findScheduleByIdFromRepo,
  updateSchedule as updateScheduleInRepo,
  softDeleteFutureSchedules,
  findNenkaTemplatesByDeceasedId,
  findMonthlyTemplateByParishionerId,
  findScheduleTemplateById,
  findMonthlyTemplatesForRange,
  findMonthlyRecordsByTemplateIds,
  findExceptionByOriginalDate,
  createSingleSchedule,
  findSevenDaysTemplatesByDeceasedId,
  findHyakkaichiTemplatesByDeceasedId,
  softDeleteUncompletedSchedulesByTemplateId,
  countNonDeletedSchedulesByTemplateId,
  findCompletedCeremonyTypesByDeceasedId,
  hardDeleteSchedule,
  findDeathDatesByParishionerIds,
} from './schedule.repository';

// ─── 日付ユーティリティ ───

/**
 * 月末日補正: 指定日がその月に存在しない場合、月末日を返す
 * 例: adjustDateForMonth(2024, 2, 30) → new Date(2024, 1, 29) = 2月29日（閏年）
 *     adjustDateForMonth(2023, 2, 30) → new Date(2023, 1, 28) = 2月28日
 */
export function adjustDateForMonth(year: number, month: number, day: number): Date {
  // month は 1-based（1=1月）で受け取る
  // UTC で日付を生成する（ローカルTZに依存しない。Vercel=UTC / ローカル=JST で同じ結果になる）
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate(); // month を渡すと前月末日
  const actualDay = Math.min(day, lastDayOfMonth);
  return new Date(Date.UTC(year, month - 1, actualDay));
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
 * enabledTypes が指定された場合、そのタイプだけ生成する
 */
export function generateSevenDaysSchedules(
  deathDate: Date,
  enabledTypes?: SevenDaysType[]
): GeneratedSchedule[] {
  const types = enabledTypes
    ? SEVEN_DAYS_TYPES.filter((entry) => enabledTypes.includes(entry.type))
    : SEVEN_DAYS_TYPES;
  return types.map((entry) => ({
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
  enabledNenkaTypes: NenkaType[]
): GeneratedSchedule[] {
  const deathYear = deathDate.getUTCFullYear();
  const deathMonth = deathDate.getUTCMonth() + 1; // 1-based
  const deathDay = deathDate.getUTCDate();

  const results: GeneratedSchedule[] = [];

  for (const nenkaType of enabledNenkaTypes) {
    const config = NENKA_YEAR_OFFSETS[nenkaType];
    if (!config) continue;

    const targetYear = deathYear + config.yearsOffset;
    // 月末日補正（2月29日命日 → 閏年でなければ2月28日）
    const scheduledDate = adjustDateForMonth(targetYear, deathMonth, deathDay);

    results.push({
      scheduledDate,
      label: config.label,
      scheduleType: 'nenka',
      nenkaType,
    });
  }

  return results;
}

// ─── 月参り仮想スケジュール（ルール＋例外パターン） ───

/**
 * テンプレートのルールから日付範囲内の仮想月参りスケジュールを計算する
 * DBには保存せず、毎回動的に生成する
 * excludeYearMonths: 除外する年月のセット（"YYYY-MM" 形式）。祥月命日の月を除外するために使用
 */
export function computeVirtualMonthlySchedules(
  template: {
    id: string;
    templeId: string;
    parishionerId: string | null;
    repeatDay: number | null;
    effectiveFrom: Date;
    effectiveUntil: Date | null;
    parishioner: {
      id: string;
      familyName: string;
      givenName: string | null;
      address: string;
      phoneNumber: string | null;
    } | null;
  },
  from: Date,
  to: Date,
  excludeYearMonths?: Set<string>
): VirtualSchedule[] {
  if (!template.repeatDay) return [];

  const results: VirtualSchedule[] = [];
  const day = template.repeatDay;

  // effectiveFrom と from の大きい方を開始点とする
  const rangeStart = template.effectiveFrom > from ? template.effectiveFrom : from;
  // effectiveUntil と to の小さい方を終了点とする
  const rangeEnd = template.effectiveUntil
    ? (template.effectiveUntil < to ? template.effectiveUntil : to)
    : to;

  if (rangeStart > rangeEnd) return [];

  // 開始月から終了月まで月単位でイテレート（UTC基準で年月を取得）
  let currentYear = rangeStart.getUTCFullYear();
  let currentMonth = rangeStart.getUTCMonth() + 1; // 1-based

  const endYear = rangeEnd.getUTCFullYear();
  const endMonth = rangeEnd.getUTCMonth() + 1;

  while (
    currentYear < endYear ||
    (currentYear === endYear && currentMonth <= endMonth)
  ) {
    const mm = String(currentMonth).padStart(2, '0');
    const yearMonth = `${currentYear}-${mm}`;

    // 祥月命日の月は月参り不要（年11回。命日の月を除外）
    if (excludeYearMonths?.has(yearMonth)) {
      currentMonth++;
      if (currentMonth > 12) { currentMonth = 1; currentYear++; }
      continue;
    }

    const scheduledDate = adjustDateForMonth(currentYear, currentMonth, day);

    // 日付が範囲内にあるかチェック
    if (scheduledDate >= rangeStart && scheduledDate <= rangeEnd) {
      const virtualId = `virtual-${template.id}-${currentYear}-${mm}`;
      const now = new Date();

      results.push({
        id: virtualId,
        templateId: template.id,
        templeId: template.templeId,
        parishionerId: template.parishionerId,
        deceasedId: null,
        scheduledDate,
        scheduledTime: null,
        label: '月忌',
        scheduleType: 'monthly',
        isActive: true,
        isCompleted: false,
        completedAt: null,
        isModified: false,
        exceptionType: null,
        originalDate: null,
        offeringId: null,
        offeringAmount: null,
        offeringIsCollected: false,
        memo: null,
        isVirtual: true,
        parishioner: template.parishioner,
        deceased: null,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 次の月へ
    currentMonth++;
    if (currentMonth > 12) {
      currentMonth = 1;
      currentYear++;
    }
  }

  return results;
}

/**
 * 仮想スケジュールとDB上の実レコード（完了済み＋例外）をマージする
 * - 完了レコード → 仮想を実レコードで置き換え
 * - CANCELLED例外 → isActive=false のレコードとして含める
 * - RESCHEDULED例外 → 変更後のレコードで置き換え
 * - DB実レコードの scheduledDate が範囲内だが originalDate が範囲外のものも追加
 */
export function mergeVirtualWithExceptions(
  virtualSchedules: VirtualSchedule[],
  dbRecords: Array<{
    id: string;
    templateId: string | null;
    scheduledDate: Date;
    scheduledTime: string | null;
    label: string;
    scheduleType: string;
    isActive: boolean;
    isCompleted: boolean;
    completedAt: Date | null;
    isModified: boolean;
    exceptionType: string | null;
    originalDate: Date | null;
    offeringId: string | null;
    memo: string | null;
    createdAt: Date;
    updatedAt: Date;
    parishioner: { id: string; familyName: string; givenName: string | null } | null;
    deceased: { id: string; secularName: string; buddhistName: string } | null;
  }>
): ScheduleListItem[] {
  // DBレコードを originalDate（なければ scheduledDate）でMap化
  // キー: "templateId-yyyy-mm-dd" 形式
  const dbByOriginalDate = new Map<string, typeof dbRecords[number]>();
  const extraRecords: typeof dbRecords[number][] = [];

  for (const rec of dbRecords) {
    const keyDate = rec.originalDate ?? rec.scheduledDate;
    const key = `${rec.templateId}-${keyDate.getUTCFullYear()}-${keyDate.getUTCMonth()}-${keyDate.getUTCDate()}`;
    dbByOriginalDate.set(key, rec);

    // RESCHEDULED例外で originalDate が仮想の範囲外にある場合、追加で含める
    if (rec.exceptionType === 'RESCHEDULED' && rec.originalDate) {
      const origKey = `${rec.templateId}-${rec.originalDate.getUTCFullYear()}-${rec.originalDate.getUTCMonth()}-${rec.originalDate.getUTCDate()}`;
      const schedKey = `${rec.templateId}-${rec.scheduledDate.getUTCFullYear()}-${rec.scheduledDate.getUTCMonth()}-${rec.scheduledDate.getUTCDate()}`;
      // originalDate で既にマッチする仮想がなく、scheduledDate が範囲内の場合
      if (origKey !== schedKey) {
        extraRecords.push(rec);
      }
    }
  }

  const results: ScheduleListItem[] = [];
  const processedDbIds = new Set<string>();

  for (const vs of virtualSchedules) {
    const keyDate = vs.scheduledDate;
    const key = `${vs.templateId}-${keyDate.getUTCFullYear()}-${keyDate.getUTCMonth()}-${keyDate.getUTCDate()}`;
    const dbRec = dbByOriginalDate.get(key);

    if (dbRec) {
      // DB実レコードで置き換え
      processedDbIds.add(dbRec.id);
      results.push({
        id: dbRec.id,
        scheduledDate: dbRec.scheduledDate,
        scheduledTime: dbRec.scheduledTime,
        label: dbRec.label,
        scheduleType: dbRec.scheduleType,
        isActive: dbRec.isActive,
        isCompleted: dbRec.isCompleted,
        isModified: dbRec.isModified,
        parishioner: dbRec.parishioner,
        deceased: dbRec.deceased,
      });
    } else {
      // 仮想スケジュールをそのまま返す
      results.push({
        id: vs.id,
        scheduledDate: vs.scheduledDate,
        scheduledTime: vs.scheduledTime,
        label: vs.label,
        scheduleType: vs.scheduleType,
        isActive: vs.isActive,
        isCompleted: vs.isCompleted,
        isModified: vs.isModified,
        isVirtual: true,
        parishioner: vs.parishioner
          ? {
              id: vs.parishioner.id,
              familyName: vs.parishioner.familyName,
              givenName: vs.parishioner.givenName,
            }
          : null,
        deceased: null,
      });
    }
  }

  // RESCHEDULED例外で scheduledDate が範囲内だが originalDate の仮想とマッチしなかったもの追加
  for (const rec of extraRecords) {
    if (!processedDbIds.has(rec.id)) {
      results.push({
        id: rec.id,
        scheduledDate: rec.scheduledDate,
        scheduledTime: rec.scheduledTime,
        label: rec.label,
        scheduleType: rec.scheduleType,
        isActive: rec.isActive,
        isCompleted: rec.isCompleted,
        isModified: rec.isModified,
        parishioner: rec.parishioner,
        deceased: rec.deceased,
      });
    }
  }

  return results;
}

/**
 * 仮想ID "virtual-{templateId}-{yyyy}-{mm}" をパースし、
 * テンプレートの repeatDay から元の仮想日付（originalDate）を算出する
 */
export function resolveVirtualId(virtualId: string): {
  templateId: string;
  year: number;
  month: number;
} {
  const match = virtualId.match(/^virtual-(.+)-(\d{4})-(\d{2})$/);
  if (!match) {
    throw new Error('不正な仮想スケジュールIDです');
  }
  return {
    templateId: match[1],
    year: parseInt(match[2], 10),
    month: parseInt(match[3], 10),
  };
}

/** 仮想IDかどうかを判定する */
export function isVirtualId(id: string): boolean {
  return id.startsWith('virtual-');
}

/**
 * 仮想スケジュールに対する例外レコードを作成する
 * RESCHEDULED: 日程変更、CANCELLED: キャンセル
 */
async function createMonthlyException(params: {
  templateId: string;
  originalDate: Date;
  exceptionType: 'RESCHEDULED' | 'CANCELLED';
  scheduledDate: Date;
  scheduledTime?: string | null;
  memo?: string | null;
  templeId: string;
  parishionerId: string | null;
  userId: string;
}) {
  const {
    templateId, originalDate, exceptionType,
    scheduledDate, scheduledTime, memo,
    templeId, parishionerId, userId,
  } = params;

  // 同一テンプレート・同一元日付の重複チェック
  const existing = await findExceptionByOriginalDate(templateId, originalDate);
  if (existing) {
    throw new Error('この日付には既に例外が設定されています。既存の例外を編集してください');
  }

  return createSingleSchedule({
    templateId,
    templeId,
    parishionerId: parishionerId ?? undefined,
    scheduleType: 'monthly',
    scheduledDate,
    scheduledTime: scheduledTime ?? null,
    label: '月忌',
    isActive: exceptionType !== 'CANCELLED',
    isModified: exceptionType === 'RESCHEDULED',
    exceptionType,
    originalDate,
    memo: memo ?? null,
    createdBy: userId,
    updatedBy: userId,
  });
}

/**
 * 仮想スケジュールをDB上の実レコードとして作成（完了処理の前段として使用）
 */
async function materializeVirtualSchedule(
  virtualId: string,
  userId: string
): Promise<string> {
  const { templateId, year, month } = resolveVirtualId(virtualId);
  const template = await findScheduleTemplateById(templateId);
  if (!template || !template.repeatDay) {
    throw new Error('スケジュールテンプレートが見つかりません');
  }

  const scheduledDate = adjustDateForMonth(year, month, template.repeatDay);

  // 既に例外/実体化済みかチェック
  const existing = await findExceptionByOriginalDate(templateId, scheduledDate);
  if (existing) {
    return existing.id; // 既に実体化されている場合はそのIDを返す
  }

  const record = await createSingleSchedule({
    templateId,
    templeId: template.templeId,
    parishionerId: template.parishionerId ?? undefined,
    scheduleType: 'monthly',
    scheduledDate,
    label: '月忌',
    originalDate: scheduledDate,
    createdBy: userId,
    updatedBy: userId,
  });

  return record.id;
}

// ─── スケジュール管理（CRUD） ───

/**
 * スケジュール一覧取得
 * 月参り以外: 従来通りDB検索
 * 月参り: テンプレートから仮想生成 → 例外マージ
 *
 * パフォーマンス最適化:
 * - テンプレート: 1クエリ
 * - 例外レコード: 1クエリ
 * - 非月参りスケジュール: 1クエリ
 * 計3クエリでN+1問題を回避
 */
export async function getSchedules(params: ScheduleSearchParams): Promise<ScheduleListItem[]> {
  const { templeId, from, to, scheduleType, isCompleted, isActive, parishionerId } = params;

  // 月参りタイプのみを指定している場合は、非月参りのDB検索をスキップ
  const isMonthlyOnly = scheduleType === 'monthly';
  // 月参り以外のタイプを指定している場合は、仮想スケジュール計算をスキップ
  const isNonMonthlyOnly = scheduleType && scheduleType !== 'monthly';

  // 1. 非月参りスケジュールをDB検索
  let nonMonthlyItems: ScheduleListItem[] = [];
  if (!isMonthlyOnly) {
    const dbSchedules = await findSchedulesByDateRange({
      templeId,
      from,
      to,
      scheduleType: isNonMonthlyOnly ? scheduleType : undefined,
      excludeScheduleType: isNonMonthlyOnly ? undefined : 'monthly',
      isCompleted,
      isActive,
      parishionerId,
    });
    nonMonthlyItems = dbSchedules.map((s) => ({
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

  // 2. 月参り仮想スケジュール計算（月参り以外を指定していない場合のみ）
  let monthlyItems: ScheduleListItem[] = [];
  if (!isNonMonthlyOnly) {
    // 2a. テンプレート取得
    const templates = await findMonthlyTemplatesForRange(templeId, from, to, parishionerId);

    if (templates.length > 0) {
      // 2b. 門徒ID → isActive のマップ（無効門徒フィルタ用）
      const parishionerActiveMap = new Map<string, boolean>();
      for (const tmpl of templates) {
        if (tmpl.parishioner) {
          parishionerActiveMap.set(tmpl.parishioner.id, tmpl.parishioner.isActive);
        }
      }

      // 2b2. 門徒ごとの月参りルールを算出（故人の命日情報から）
      // - 上限日: 最大命日 + 49年の同月末（50回忌 = 弔い上げ。以降は月参り不要）
      // - 除外月: 各故人の祥月命日の月（命日と同年同月は月参り不要。年11回）
      const parishionerIds = [...parishionerActiveMap.keys()];
      const deathDates = await findDeathDatesByParishionerIds(parishionerIds);

      // 門徒ごとの最大命日 → 上限日マップ
      const monthlyLimitMap = new Map<string, Date>();
      // 門徒ごとの祥月命日除外年月セット
      const excludeYearMonthsMap = new Map<string, Set<string>>();

      for (const { parishionerId: pId, deathDate } of deathDates) {
        // 上限日: 最大命日を更新
        const existing = monthlyLimitMap.get(pId);
        if (!existing || deathDate > existing) {
          const limitYear = deathDate.getUTCFullYear() + 49;
          const limitMonth = deathDate.getUTCMonth(); // 0-based
          const monthEnd = new Date(Date.UTC(limitYear, limitMonth + 1, 0, 23, 59, 59, 999));
          monthlyLimitMap.set(pId, monthEnd);
        }

        // 除外月: 命日から49年分の祥月命日の月を登録
        const deathYear = deathDate.getUTCFullYear();
        const deathMonth = deathDate.getUTCMonth() + 1; // 1-based
        let excludeSet = excludeYearMonthsMap.get(pId);
        if (!excludeSet) {
          excludeSet = new Set<string>();
          excludeYearMonthsMap.set(pId, excludeSet);
        }
        const mm = String(deathMonth).padStart(2, '0');
        for (let y = deathYear; y <= deathYear + 49; y++) {
          excludeSet.add(`${y}-${mm}`);
        }
      }

      // 2c. 仮想スケジュール計算（門徒ごとの上限日・除外月を適用）
      // 故人がゼロ件の門徒は仮想スケジュールを生成しない（月参りの対象外）
      // 同一門徒・同一年月の重複排除: 複数テンプレートが存在する場合、最新テンプレートのみ採用
      const allVirtual: VirtualSchedule[] = [];
      const seenParishionerYearMonth = new Set<string>();
      for (const tmpl of templates) {
        if (!tmpl.parishionerId) continue;
        const limit = monthlyLimitMap.get(tmpl.parishionerId);
        if (!limit) continue; // 故人ゼロ件 → スキップ
        const effectiveTo = limit < to ? limit : to;
        const excludeYearMonths = excludeYearMonthsMap.get(tmpl.parishionerId);
        const virtual = computeVirtualMonthlySchedules(tmpl, from, effectiveTo, excludeYearMonths);
        for (const vs of virtual) {
          const y = vs.scheduledDate.getUTCFullYear();
          const m = vs.scheduledDate.getUTCMonth();
          const dedupKey = `${tmpl.parishionerId}-${y}-${m}`;
          if (seenParishionerYearMonth.has(dedupKey)) continue;
          seenParishionerYearMonth.add(dedupKey);
          allVirtual.push(vs);
        }
      }

      // 2d. DB上の月参り実レコード取得（完了済み＋例外）
      const templateIds = templates.map((t) => t.id);
      const dbRecords = await findMonthlyRecordsByTemplateIds(templateIds, from, to);

      // 2e. マージ
      const merged = mergeVirtualWithExceptions(allVirtual, dbRecords as Parameters<typeof mergeVirtualWithExceptions>[1]);

      // 2f. フィルタ適用（isCompleted/isActive + 無効門徒の未完了スケジュール除外）
      monthlyItems = merged.filter((item) => {
        if (isCompleted !== undefined && item.isCompleted !== isCompleted) return false;
        if (isActive !== undefined && item.isActive !== isActive) return false;
        // 無効化された門徒の未完了スケジュールは除外（完了済みは実績として表示維持）
        if (!item.isCompleted && item.parishioner) {
          const active = parishionerActiveMap.get(item.parishioner.id);
          if (active === false) return false;
        }
        return true;
      });
    }
  }

  // 3. 結合してソート
  const allItems = [...nonMonthlyItems, ...monthlyItems];
  allItems.sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime());

  return allItems;
}

/** スケジュール詳細取得 — 仮想ID対応 */
export async function getScheduleById(id: string): Promise<ScheduleDetail> {
  // 仮想IDの場合: テンプレートから詳細を構築
  if (isVirtualId(id)) {
    const { templateId, year, month } = resolveVirtualId(id);
    const template = await findScheduleTemplateById(templateId);
    if (!template || !template.repeatDay) {
      throw new Error('スケジュールが見つかりません');
    }

    const scheduledDate = adjustDateForMonth(year, month, template.repeatDay);
    const now = new Date();

    return {
      id,
      templateId: template.id,
      scheduledDate,
      scheduledTime: null,
      label: '月忌',
      scheduleType: 'monthly',
      isActive: true,
      isCompleted: false,
      completedAt: null,
      isModified: false,
      exceptionType: null,
      originalDate: null,
      offeringId: null,
      offeringAmount: null,
      offeringIsCollected: false,
      memo: null,
      parishioner: template.parishioner
        ? {
            id: template.parishioner.id,
            familyName: template.parishioner.familyName,
            givenName: template.parishioner.givenName,
            address: template.parishioner.address,
            phoneNumber: template.parishioner.phoneNumber,
            postalCode: template.parishioner.postalCode,
          }
        : null,
      deceased: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  // 実IDの場合: 従来通りDB検索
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
    exceptionType: schedule.exceptionType,
    originalDate: schedule.originalDate,
    // include 経由のリレーションには $extends の論理削除フィルタが効かないため、
    // deletedAt を手動チェックして削除済みお布施を除外する
    offeringId: schedule.offering?.deletedAt ? null : schedule.offeringId,
    offeringAmount: schedule.offering?.deletedAt ? null : (schedule.offering?.amount ?? null),
    offeringIsCollected: schedule.offering?.deletedAt ? false : (schedule.offering?.isCollected ?? false),
    memo: schedule.memo,
    parishioner: schedule.parishioner
      ? {
          id: schedule.parishioner.id,
          familyName: schedule.parishioner.familyName,
          givenName: schedule.parishioner.givenName,
          address: schedule.parishioner.address,
          phoneNumber: schedule.parishioner.phoneNumber,
          postalCode: schedule.parishioner.postalCode,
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

/** スケジュール単一編集（日付・時刻変更） — 仮想ID対応 */
export async function editSchedule(
  id: string,
  scheduledDate: Date,
  scheduledTime: string | null | undefined,
  memo: string | null | undefined,
  userId: string,
  clientUpdatedAt?: string
) {
  // 仮想IDの場合: RESCHEDULED例外を作成
  if (isVirtualId(id)) {
    const { templateId, year, month } = resolveVirtualId(id);
    const template = await findScheduleTemplateById(templateId);
    if (!template || !template.repeatDay) {
      throw new Error('スケジュールが見つかりません');
    }

    const originalDate = adjustDateForMonth(year, month, template.repeatDay);

    return createMonthlyException({
      templateId: template.id,
      originalDate,
      exceptionType: 'RESCHEDULED',
      scheduledDate,
      scheduledTime: scheduledTime ?? null,
      memo: memo ?? null,
      templeId: template.templeId,
      parishionerId: template.parishionerId,
      userId,
    });
  }

  // 実IDの場合: 従来通りDB更新
  const schedule = await findScheduleByIdFromRepo(id);
  if (!schedule) {
    throw new Error('スケジュールが見つかりません');
  }
  if (clientUpdatedAt) assertNotStale(schedule.updatedAt, clientUpdatedAt);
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

/** スケジュールキャンセル（isActive = false） — 仮想ID対応 */
export async function cancelSchedule(id: string, userId: string, clientUpdatedAt?: string) {
  // 仮想IDの場合: CANCELLED例外を作成
  if (isVirtualId(id)) {
    const { templateId, year, month } = resolveVirtualId(id);
    const template = await findScheduleTemplateById(templateId);
    if (!template || !template.repeatDay) {
      throw new Error('スケジュールが見つかりません');
    }

    const originalDate = adjustDateForMonth(year, month, template.repeatDay);

    return createMonthlyException({
      templateId: template.id,
      originalDate,
      exceptionType: 'CANCELLED',
      scheduledDate: originalDate,
      templeId: template.templeId,
      parishionerId: template.parishionerId,
      userId,
    });
  }

  // 実IDの場合: 従来通り isActive=false に更新
  const schedule = await findScheduleByIdFromRepo(id);
  if (!schedule) {
    throw new Error('スケジュールが見つかりません');
  }
  if (clientUpdatedAt) assertNotStale(schedule.updatedAt, clientUpdatedAt);
  if (schedule.isCompleted) {
    throw new Error('完了済みのスケジュールはキャンセルできません');
  }

  return updateScheduleInRepo(id, {
    isActive: false,
    updatedBy: userId,
  });
}

/** スケジュールのキャンセル解除（isActive = true に戻す） */
export async function restoreSchedule(id: string, userId: string, clientUpdatedAt?: string) {
  const schedule = await findScheduleByIdFromRepo(id);
  if (!schedule) {
    throw new Error('スケジュールが見つかりません');
  }
  if (clientUpdatedAt) assertNotStale(schedule.updatedAt, clientUpdatedAt);
  if (schedule.isActive) {
    throw new Error('このスケジュールはキャンセルされていません');
  }
  if (schedule.isCompleted) {
    throw new Error('完了済みのスケジュールは復元できません');
  }

  return updateScheduleInRepo(id, {
    isActive: true,
    updatedBy: userId,
  });
}

/**
 * 完了済みスケジュールの完了取消
 * - Offering を物理削除し、Schedule の完了状態をリセット
 * - 月参り（scheduleType = 'monthly'）の場合は Schedule 自体も物理削除して仮想スケジュールに戻す
 * - 締め済み会計年度の場合はエラー
 */
export async function uncompleteSchedule(id: string, userId: string, clientUpdatedAt?: string) {
  const schedule = await findScheduleByIdFromRepo(id);
  if (!schedule) {
    throw new Error('スケジュールが見つかりません');
  }
  if (clientUpdatedAt) assertNotStale(schedule.updatedAt, clientUpdatedAt);
  if (!schedule.isCompleted) {
    throw new Error('このスケジュールは完了していません');
  }

  // 締め済みチェック
  if (schedule.offeringId) {
    const temple = await findTempleById(schedule.templeId);
    if (!temple) throw new Error('寺院が見つかりません');
    const client = getClient();
    const offering = await client.offering.findFirst({ where: { id: schedule.offeringId } });
    if (offering) {
      const fiscalYear = getFiscalYear(offering.offeringDate, temple.fiscalYearStartMonth);
      const closing = await findFiscalYearClosing(schedule.templeId, fiscalYear);
      if (closing?.isClosed) {
        throw new Error(`会計年度 ${fiscalYear} は締め済みのため完了取消できません`);
      }
    }
  }

  const isMonthly = schedule.scheduleType === 'monthly';

  return withTransaction(async () => {
    const client = getClient();

    // Offering を物理削除
    if (schedule.offeringId) {
      // まず Schedule の offeringId を外す（FK制約）
      await client.schedule.update({
        where: { id },
        data: { offeringId: null, updatedBy: userId },
      });
      await client.offering.delete({ where: { id: schedule.offeringId } });
    }

    if (isMonthly) {
      // 月参りは Schedule レコードを物理削除して仮想スケジュールに戻す
      await hardDeleteSchedule(id);
      return { deleted: true, scheduleType: 'monthly' };
    } else {
      // 年回・七日法要・百箇日等は完了フラグをリセット
      const updated = await client.schedule.update({
        where: { id },
        data: {
          isCompleted: false,
          completedAt: null,
          updatedBy: userId,
        },
      });
      return { deleted: false, schedule: updated };
    }
  });
}

/**
 * 月参りスケジュールの一括変更（指定日以降を再生成）
 * PRD 4.5.4: 旧テンプレートの effectiveUntil を設定し、新テンプレートを作成
 * 仮想化後: 実スケジュールの一括削除・再生成は不要（テンプレート操作のみ）
 */
export async function rescheduleMonthlyFromDate(
  templateId: string,
  newDay: number,
  effectiveFrom: Date,
  templeId: string,
  parishionerId: string,
  userId: string
) {
  // 旧テンプレート終了 + 例外削除 + 新テンプレート作成をアトミックに実行
  return withTransaction(async () => {
    // 1. 旧テンプレートの effectiveUntil を設定（effectiveFrom の前日、UTC基準）
    const effectiveUntil = new Date(effectiveFrom);
    effectiveUntil.setUTCDate(effectiveUntil.getUTCDate() - 1);
    await updateScheduleTemplate(templateId, {
      effectiveUntil,
      updatedBy: userId,
    });

    // 2. 旧テンプレートに紐づく例外で effectiveFrom 以降のものを論理削除
    // （日程変更済みの未完了レコードなど）
    await softDeleteFutureSchedules(templateId, effectiveFrom, userId);

    // 3. 新テンプレート作成（仮想スケジュールは自動計算される）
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

    return newTemplate;
  });
}

// ─── 故人登録時の一括スケジュール生成 ───

/**
 * 故人登録時にスケジュールを一括生成する（PRD 4.4.2, 4.5.5）
 *
 * 生成対象:
 * 1. 七日法要（個別の perform フラグが true のもののみ）
 * 2. 百箇日（performHyakkaichi=true の場合）
 * 3. 年回法要（enabledNenkaTypes で指定されたもの）
 * 4. 月参り（monthlyMemorialDay が設定済みの場合 — テンプレート作成のみ）
 *
 * 注意:
 * - 月参りスケジュールは門徒に紐づく（deceasedId = NULL）
 * - 月参りは仮想化済みのため、テンプレート作成のみ（実スケジュールは動的計算）
 * - 七日法要・百箇日・年回は故人に紐づき、従来通りDB保存
 */
export async function generateAllSchedulesForDeceased(params: {
  templeId: string;
  parishionerId: string;
  deceasedId: string;
  deathDate: Date;
  enabledSevenDaysTypes: SevenDaysType[];
  performHyakkaichi: boolean;
  enabledNenkaTypes: NenkaType[];
  monthlyMemorialDay: number | null;
  monthlyVisitEnabled: boolean;
  userId: string;
  rescheduleFrom?: string;
}) {
  const {
    templeId,
    parishionerId,
    deceasedId,
    deathDate,
    enabledSevenDaysTypes,
    performHyakkaichi,
    enabledNenkaTypes,
    monthlyMemorialDay,
    monthlyVisitEnabled,
    userId,
    rescheduleFrom,
  } = params;

  // --- 1. 七日法要（個別に有効化されたもののみ生成） ---
  if (enabledSevenDaysTypes.length > 0) {
    const sevenDays = generateSevenDaysSchedules(deathDate, enabledSevenDaysTypes);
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
  if (enabledNenkaTypes.length > 0) {
    const nenkaSchedules = generateNenkaSchedules(deathDate, enabledNenkaTypes);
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

  // --- 4. 月参り（テンプレート作成のみ — 実スケジュールは仮想化により動的計算） ---
  if (monthlyMemorialDay && monthlyVisitEnabled) {
    const existingTemplate = await findMonthlyTemplateByParishionerId(parishionerId);
    if (!existingTemplate) {
      // テンプレートなし → 新規作成
      await createScheduleTemplate({
        templeId,
        parishionerId,
        scheduleType: 'monthly',
        repeatPattern: 'monthly',
        repeatDay: monthlyMemorialDay,
        effectiveFrom: deathDate,
        isActive: true,
        createdBy: userId,
        updatedBy: userId,
      });
    } else if (existingTemplate.repeatDay !== monthlyMemorialDay) {
      // 月忌日が変わった → 旧テンプレート終了 + 新テンプレート作成（2人目以降の故人登録で月忌日変更時）
      // rescheduleFrom が指定されていればユーザー指定の適用開始日を使用、なければ命日を使用
      const effectiveFrom = rescheduleFrom ? new Date(rescheduleFrom) : deathDate;
      await rescheduleMonthlyFromDate(
        existingTemplate.id,
        monthlyMemorialDay,
        effectiveFrom,
        templeId,
        parishionerId,
        userId,
      );
    }
  }
}

// ─── スケジュール完了 + お布施記録作成（トランザクション） ───

/**
 * スケジュールを完了し、お布施記録を作成する（PRD 4.5.3）
 * 仮想ID対応: 仮想スケジュールの場合はまず実体化してから完了処理を行う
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
  let { scheduleId } = params;
  const { templeId, offeringTypeId, amount, isCollected, memo, userId } = params;

  // 仮想IDの場合: まず実体化
  if (isVirtualId(scheduleId)) {
    scheduleId = await materializeVirtualSchedule(scheduleId, userId);
  }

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
  const result = await withTransaction(async () => {
    const client = getClient();
    const offering = await client.offering.create({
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

    const updatedSchedule = await client.schedule.update({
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
 * 2. 新しい enabledNenkaTypes で年回スケジュールを再生成
 * 3. 完了済みスケジュールは保持される（softDeleteFutureSchedules が除外）
 */
export async function regenerateNenkaSchedules(params: {
  deceasedId: string;
  templeId: string;
  parishionerId: string;
  deathDate: Date;
  enabledNenkaTypes: NenkaType[];
  effectiveFrom: Date;
  userId: string;
}) {
  const {
    deceasedId, templeId, parishionerId, deathDate,
    enabledNenkaTypes, effectiveFrom, userId,
  } = params;

  // 1. 既存の年回テンプレートを取得し、指定日以降の未完了スケジュールを論理削除
  const existingTemplates = await findNenkaTemplatesByDeceasedId(deceasedId);
  for (const tmpl of existingTemplates) {
    await softDeleteFutureSchedules(tmpl.id, effectiveFrom, userId);
  }

  // 2. 完了済みの年回種別を取得（重複作成防止）
  const completedRecords = await findCompletedCeremonyTypesByDeceasedId(deceasedId);
  const completedNenkaTypes = new Set(
    completedRecords
      .filter((r) => r.scheduleType === 'nenka' && r.template?.nenkaType)
      .map((r) => r.template!.nenkaType!)
  );

  // 3. 新しい年回スケジュールを生成（完了済み種別は除外）
  if (enabledNenkaTypes.length === 0) return;

  const nenkaSchedules = generateNenkaSchedules(deathDate, enabledNenkaTypes);

  // effectiveFrom 以降かつ完了済みでないスケジュールのみ作成
  const futureSchedules = nenkaSchedules.filter(
    (s) => s.scheduledDate >= effectiveFrom && (!s.nenkaType || !completedNenkaTypes.has(s.nenkaType))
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

// ─── 七日法要・百箇日スケジュール同期（故人編集時） ───

/**
 * 七日法要スケジュールを同期する
 * - 無効化された種別: 未完了スケジュールを論理削除
 * - 新規有効化された種別: テンプレート + スケジュールを作成
 * - 完了済みスケジュールは保持される
 */
export async function syncSevenDaysSchedules(params: {
  deceasedId: string;
  templeId: string;
  parishionerId: string;
  deathDate: Date;
  enabledSevenDaysTypes: SevenDaysType[];
  userId: string;
}) {
  const { deceasedId, templeId, parishionerId, deathDate, enabledSevenDaysTypes, userId } = params;

  // 既存テンプレートを取得
  const existingTemplates = await findSevenDaysTemplatesByDeceasedId(deceasedId);
  const existingTypeSet = new Set(existingTemplates.map((t) => t.sevenDaysType));
  const enabledSet = new Set(enabledSevenDaysTypes);

  // 無効化された種別の未完了スケジュールを削除
  for (const tmpl of existingTemplates) {
    if (tmpl.sevenDaysType && !enabledSet.has(tmpl.sevenDaysType as SevenDaysType)) {
      await softDeleteUncompletedSchedulesByTemplateId(tmpl.id, userId);
    }
  }

  // 再有効化: テンプレートは残っているがスケジュールが全削除された種別を再作成
  for (const tmpl of existingTemplates) {
    if (tmpl.sevenDaysType && enabledSet.has(tmpl.sevenDaysType as SevenDaysType)) {
      const count = await countNonDeletedSchedulesByTemplateId(tmpl.id);
      if (count === 0) {
        // 既存テンプレートにスケジュールを再作成
        const schedules = generateSevenDaysSchedules(deathDate, [tmpl.sevenDaysType as SevenDaysType]);
        if (schedules.length > 0) {
          await createManySchedules([{
            templateId: tmpl.id,
            templeId,
            parishionerId,
            deceasedId,
            scheduleType: schedules[0].scheduleType,
            scheduledDate: schedules[0].scheduledDate,
            label: schedules[0].label,
            createdBy: userId,
            updatedBy: userId,
          }]);
        }
      }
    }
  }

  // 新規有効化された種別のスケジュールを作成（テンプレートが存在しない場合）
  const newTypes = enabledSevenDaysTypes.filter((t) => !existingTypeSet.has(t));
  if (newTypes.length > 0) {
    const schedules = generateSevenDaysSchedules(deathDate, newTypes);
    for (const s of schedules) {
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
}

/**
 * 百箇日スケジュールを同期する
 * - 無効化: 未完了スケジュールを論理削除
 * - 新規有効化: テンプレート + スケジュールを作成
 */
export async function syncHyakkaichiSchedule(params: {
  deceasedId: string;
  templeId: string;
  parishionerId: string;
  deathDate: Date;
  performHyakkaichi: boolean;
  userId: string;
}) {
  const { deceasedId, templeId, parishionerId, deathDate, performHyakkaichi, userId } = params;

  const existingTemplates = await findHyakkaichiTemplatesByDeceasedId(deceasedId);

  if (!performHyakkaichi) {
    // 無効化: 既存テンプレートの未完了スケジュールを削除
    for (const tmpl of existingTemplates) {
      await softDeleteUncompletedSchedulesByTemplateId(tmpl.id, userId);
    }
    return;
  }

  // 有効化
  if (existingTemplates.length === 0) {
    // テンプレートが存在しない → 新規作成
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
  } else {
    // 再有効化: テンプレートは残っているがスケジュールが全削除された場合に再作成
    for (const tmpl of existingTemplates) {
      const count = await countNonDeletedSchedulesByTemplateId(tmpl.id);
      if (count === 0) {
        const hyakkaichi = generateHyakkaichiSchedule(deathDate);
        await createManySchedules([{
          templateId: tmpl.id,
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
    }
  }
}

// ─── 完了済み儀式種別の取得（故人編集画面のグレーアウト用） ───

/**
 * 故人IDに紐づく完了済みスケジュールの儀式種別を返す
 */
export async function getCompletedCeremonyTypes(deceasedId: string) {
  const records = await findCompletedCeremonyTypesByDeceasedId(deceasedId);

  const completedNenkaTypes: string[] = [];
  const completedSevenDaysTypes: string[] = [];
  let isHyakkaichiCompleted = false;

  for (const r of records) {
    if (r.scheduleType === 'nenka' && r.template?.nenkaType) {
      completedNenkaTypes.push(r.template.nenkaType);
    } else if (r.scheduleType === 'sevendays' && r.template?.sevenDaysType) {
      completedSevenDaysTypes.push(r.template.sevenDaysType);
    } else if (r.scheduleType === 'hyakkaichi') {
      isHyakkaichiCompleted = true;
    }
  }

  return { completedNenkaTypes, completedSevenDaysTypes, isHyakkaichiCompleted };
}

// ─── 命日変更時の未完了スケジュール一括削除（日付再計算の前処理） ───

/**
 * 故人に紐づく七日法要の未完了スケジュールを全て論理削除する
 * 命日変更時に呼び出し、その後 syncSevenDaysSchedules で正しい日付で再作成する
 */
export async function softDeleteUncompletedSevenDaysSchedules(
  deceasedId: string,
  userId: string
) {
  const templates = await findSevenDaysTemplatesByDeceasedId(deceasedId);
  for (const tmpl of templates) {
    await softDeleteUncompletedSchedulesByTemplateId(tmpl.id, userId);
  }
}

/**
 * 故人に紐づく百箇日の未完了スケジュールを全て論理削除する
 * 命日変更時に呼び出し、その後 syncHyakkaichiSchedule で正しい日付で再作成する
 */
export async function softDeleteUncompletedHyakkaichiSchedules(
  deceasedId: string,
  userId: string
) {
  const templates = await findHyakkaichiTemplatesByDeceasedId(deceasedId);
  for (const tmpl of templates) {
    await softDeleteUncompletedSchedulesByTemplateId(tmpl.id, userId);
  }
}
