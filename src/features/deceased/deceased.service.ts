// 故人管理 - ビジネスロジック
import { assertNotStale } from '@/lib/optimistic-lock';
import { ensureNoRelatedOfferings } from '@/lib/deletion-guard';
import { withTransaction } from '@/lib/prisma';
import type { CreateDeceasedInput, UpdateDeceasedInput } from './deceased.types';
import {
  findDeceasedByParishionerId,
  findDeceasedById,
  createDeceased,
  updateDeceased,
  deactivateDeceased,
  activateDeceased,
  softDeleteDeceased,
} from './deceased.repository';
import { findParishionerById, updateParishioner } from '@/features/parishioner/parishioner.repository';
import {
  generateAllSchedulesForDeceased,
  regenerateNenkaSchedules,
  syncSevenDaysSchedules,
  syncHyakkaichiSchedule,
  softDeleteUncompletedSevenDaysSchedules,
  softDeleteUncompletedHyakkaichiSchedules,
  rescheduleMonthlyFromDate,
} from '@/features/schedule/schedule.service';
import { findMonthlyTemplateByParishionerId } from '@/features/schedule/schedule.repository';
import { countOfferingsByDeceased } from '@/features/offering/offering.repository';
import { getEnabledSevenDaysTypes, getEnabledNenkaTypes } from '@/features/schedule/schedule.types';

/** 故人一覧取得（門徒に紐づく） */
export async function getDeceasedByParishioner(parishionerId: string) {
  return findDeceasedByParishionerId(parishionerId);
}

/** 故人詳細取得 */
export async function getDeceasedById(id: string) {
  const deceased = await findDeceasedById(id);
  if (!deceased) {
    throw new Error('故人が見つかりません');
  }
  return deceased;
}

/**
 * 故人登録前に月参り日の状態を確認する
 * 2人目以降の故人登録時、既存の monthlyMemorialDay をフロントに返す
 */
export async function checkMonthlyDayStatus(parishionerId: string) {
  const parishioner = await findParishionerById(parishionerId);
  if (!parishioner) throw new Error('門徒が見つかりません');

  const existingDeceased = await findDeceasedByParishionerId(parishionerId);

  return {
    hasExistingDeceased: existingDeceased.length > 0,
    currentMonthlyDay: parishioner.monthlyMemorialDay,
    monthlyVisitEnabled: parishioner.monthlyVisitEnabled,
  };
}

/**
 * 故人登録（PRD 4.4.2, 4.5.5）
 * - 門徒の最初の故人: monthlyMemorialDay を命日の日に自動設定 + スケジュール生成
 * - 2人目以降: updateMonthlyDay=true の場合のみ月参り日を変更
 * - monthlyVisitEnabled が false の場合、enableMonthlyVisit=true の時のみ有効化する
 * - 七日法要・百箇日・年回のスケジュールを自動生成
 */
export async function registerDeceased(
  input: CreateDeceasedInput,
  parishionerId: string,
  templeId: string,
  userId: string,
  updateMonthlyDay?: boolean,
  enableMonthlyVisit?: boolean,
  rescheduleFrom?: string,
) {
  // 故人作成 + 門徒更新 + スケジュール生成をアトミックに実行
  return withTransaction(async () => {
    const deathDate = new Date(input.deathDate);

    const deceased = await createDeceased({
      parishionerId,
      secularName: input.secularName,
      secularNameKana: input.secularNameKana,
      buddhistName: input.buddhistName,
      relationship: input.relationship,
      deathDate,
      gender: input.gender,
      birthDate: input.birthDate ? new Date(input.birthDate) : undefined,
      gravePostalCode: input.gravePostalCode,
      graveAddress: input.graveAddress,
      graveCemeteryName: input.graveCemeteryName,
      performShonichi: input.performShonichi,
      performFutananoka: input.performFutananoka,
      performMinanoka: input.performMinanoka,
      performYonanoka: input.performYonanoka,
      performItsunanoka: input.performItsunanoka,
      performMunanoka: input.performMunanoka,
      performNanananoka: input.performNanananoka,
      performHyakkaichi: input.performHyakkaichi,
      nenka1st: input.nenka1st,
      nenka3rd: input.nenka3rd,
      nenka7th: input.nenka7th,
      nenka13th: input.nenka13th,
      nenka17th: input.nenka17th,
      nenka23rd: input.nenka23rd,
      nenka27th: input.nenka27th,
      nenka33rd: input.nenka33rd,
      nenka50th: input.nenka50th,
      memo: input.memo,
      createdBy: userId,
      updatedBy: userId,
    });

    // --- 月参り日の自動設定（PRD 4.5.5）---
    const parishioner = await findParishionerById(parishionerId);
    if (!parishioner) throw new Error('門徒が見つかりません');

    const existingDeceased = await findDeceasedByParishionerId(parishionerId);
    const newDay = deathDate.getDate();
    let monthlyMemorialDay = parishioner.monthlyMemorialDay;
    let monthlyVisitEnabled = parishioner.monthlyVisitEnabled;

    if (existingDeceased.length === 1) {
      // 最初の故人 → 命日の日を月忌日に自動設定
      monthlyMemorialDay = newDay;
      // monthlyVisitEnabled: 既にONならそのまま、OFFの場合はユーザーが承認した場合のみONにする
      if (parishioner.monthlyVisitEnabled || enableMonthlyVisit) {
        monthlyVisitEnabled = true;
      }
      await updateParishioner(parishionerId, {
        monthlyMemorialDay: newDay,
        ...(!parishioner.monthlyVisitEnabled && enableMonthlyVisit && { monthlyVisitEnabled: true }),
        updatedBy: userId,
      });
    } else if (updateMonthlyDay) {
      // 2人目以降 + ユーザーが月参り日変更を選択
      monthlyMemorialDay = newDay;
      await updateParishioner(parishionerId, {
        monthlyMemorialDay: newDay,
        updatedBy: userId,
      });
    }

    // --- スケジュール自動生成 ---
    await generateAllSchedulesForDeceased({
      templeId,
      parishionerId,
      deceasedId: deceased.id,
      deathDate,
      enabledSevenDaysTypes: getEnabledSevenDaysTypes(input),
      performHyakkaichi: input.performHyakkaichi ?? false,
      enabledNenkaTypes: getEnabledNenkaTypes(input),
      monthlyMemorialDay,
      monthlyVisitEnabled,
      userId,
      rescheduleFrom,
    });

    return deceased;
  });
}

/**
 * 故人更新（PRD 4.4.3）
 * - 法要設定変更時: regenerateSchedules=true でスケジュール同期
 * - 命日変更時: 未完了スケジュールを自動で正しい日付に再生成（確認ダイアログなし）
 * - updateMonthlyDay=true: 月参り日を新しい命日の日に変更
 */
export async function editDeceased(
  id: string,
  input: UpdateDeceasedInput,
  userId: string,
  options?: {
    regenerateSchedules?: boolean;
    effectiveFrom?: string;
    templeId?: string;
    clientUpdatedAt?: string;
    updateMonthlyDay?: boolean;
    rescheduleFrom?: string;
  }
) {
  const existing = await getDeceasedById(id);
  if (options?.clientUpdatedAt) assertNotStale(existing.updatedAt, options.clientUpdatedAt);

  // 命日が変更されたか判定
  const deathDateChanged = !!(
    input.deathDate &&
    new Date(input.deathDate).getTime() !== existing.deathDate.getTime()
  );

  // 故人更新 + スケジュール同期をアトミックに実行
  return withTransaction(async () => {
    const updated = await updateDeceased(id, {
      secularName: input.secularName,
      secularNameKana: input.secularNameKana,
      buddhistName: input.buddhistName,
      relationship: input.relationship,
      deathDate: input.deathDate ? new Date(input.deathDate) : undefined,
      gender: input.gender,
      birthDate: input.birthDate ? new Date(input.birthDate) : undefined,
      gravePostalCode: input.gravePostalCode,
      graveAddress: input.graveAddress,
      graveCemeteryName: input.graveCemeteryName,
      performShonichi: input.performShonichi,
      performFutananoka: input.performFutananoka,
      performMinanoka: input.performMinanoka,
      performYonanoka: input.performYonanoka,
      performItsunanoka: input.performItsunanoka,
      performMunanoka: input.performMunanoka,
      performNanananoka: input.performNanananoka,
      performHyakkaichi: input.performHyakkaichi,
      nenka1st: input.nenka1st,
      nenka3rd: input.nenka3rd,
      nenka7th: input.nenka7th,
      nenka13th: input.nenka13th,
      nenka17th: input.nenka17th,
      nenka23rd: input.nenka23rd,
      nenka27th: input.nenka27th,
      nenka33rd: input.nenka33rd,
      nenka50th: input.nenka50th,
      memo: input.memo,
      updatedBy: userId,
    });

    // 命日変更時: 未完了スケジュールを全削除してから再生成（完了済みは保持）
    // 命日変更は法要設定変更を内包するため、両方同時に起きても二重実行しない
    if (deathDateChanged && options?.templeId) {
      const newDeathDate = new Date(input.deathDate!);
      const ceremonyInput = { ...existing, ...input };

      // 七日法要: 未完了を削除 → 新しい命日で再作成
      await softDeleteUncompletedSevenDaysSchedules(id, userId);
      await syncSevenDaysSchedules({
        deceasedId: id,
        templeId: options.templeId,
        parishionerId: existing.parishionerId,
        deathDate: newDeathDate,
        enabledSevenDaysTypes: getEnabledSevenDaysTypes(ceremonyInput),
        userId,
      });

      // 百箇日: 未完了を削除 → 新しい命日で再作成
      await softDeleteUncompletedHyakkaichiSchedules(id, userId);
      await syncHyakkaichiSchedule({
        deceasedId: id,
        templeId: options.templeId,
        parishionerId: existing.parishionerId,
        deathDate: newDeathDate,
        performHyakkaichi: ceremonyInput.performHyakkaichi ?? false,
        userId,
      });

      // 年回: 全期間の未完了を削除 → 再生成（effectiveFrom を過去の日付にして全範囲対象）
      await regenerateNenkaSchedules({
        deceasedId: id,
        templeId: options.templeId,
        parishionerId: existing.parishionerId,
        deathDate: newDeathDate,
        enabledNenkaTypes: getEnabledNenkaTypes(ceremonyInput),
        effectiveFrom: new Date(0), // 全期間対象
        userId,
      });
    } else if (options?.regenerateSchedules && options.templeId) {
      // 法要設定変更のみ（命日変更なし）: 既存のフロー
      const deathDate = input.deathDate ? new Date(input.deathDate) : existing.deathDate;
      const ceremonyInput = { ...existing, ...input };

      // 七日法要の同期
      await syncSevenDaysSchedules({
        deceasedId: id,
        templeId: options.templeId,
        parishionerId: existing.parishionerId,
        deathDate,
        enabledSevenDaysTypes: getEnabledSevenDaysTypes(ceremonyInput),
        userId,
      });

      // 百箇日の同期
      await syncHyakkaichiSchedule({
        deceasedId: id,
        templeId: options.templeId,
        parishionerId: existing.parishionerId,
        deathDate,
        performHyakkaichi: ceremonyInput.performHyakkaichi ?? false,
        userId,
      });

      // 年回の再生成（effectiveFrom が指定された場合のみ）
      if (options.effectiveFrom) {
        await regenerateNenkaSchedules({
          deceasedId: id,
          templeId: options.templeId,
          parishionerId: existing.parishionerId,
          deathDate,
          enabledNenkaTypes: getEnabledNenkaTypes(ceremonyInput),
          effectiveFrom: new Date(options.effectiveFrom),
          userId,
        });
      }
    }

    // 月参り日の更新（フロントからの指示に基づく）
    if (options?.updateMonthlyDay && input.deathDate && options.templeId) {
      const newDay = new Date(input.deathDate).getUTCDate();
      await updateParishioner(existing.parishionerId, {
        monthlyMemorialDay: newDay,
        updatedBy: userId,
      });

      // 月参りテンプレートのリスケジュール（適用開始日以降のスケジュールを新しい月忌日で再生成）
      const monthlyTemplate = await findMonthlyTemplateByParishionerId(existing.parishionerId);
      if (monthlyTemplate) {
        const effectiveFrom = options.rescheduleFrom
          ? new Date(options.rescheduleFrom)
          : new Date(input.deathDate);
        await rescheduleMonthlyFromDate(
          monthlyTemplate.id,
          newDay,
          effectiveFrom,
          options.templeId,
          existing.parishionerId,
          userId,
        );
      }
    }

    return updated;
  });
}

/** 故人削除（論理削除 + 連鎖削除） */
export async function removeDeceased(id: string, userId: string) {
  await getDeceasedById(id); // 存在確認

  // お布施記録が紐づく故人は削除不可（税務データ保全）
  await ensureNoRelatedOfferings(
    () => countOfferingsByDeceased(id),
    '削除ではなく無効化をご利用ください'
  );

  return softDeleteDeceased(id, userId);
}

/** 故人無効化（isActive = false。論理削除ではない） */
export async function deactivateDeceasedService(id: string, userId: string) {
  await getDeceasedById(id);
  return deactivateDeceased(id, userId);
}

/** 故人再有効化（isActive = true） */
export async function activateDeceasedService(id: string, userId: string) {
  await getDeceasedById(id);
  return activateDeceased(id, userId);
}
