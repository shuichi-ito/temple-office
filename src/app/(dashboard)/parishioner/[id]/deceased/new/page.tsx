'use client';

import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useParams } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import {
  createDeceasedSchema,
  type CreateDeceasedFormData,
  NENKA_TYPES,
} from '@/features/deceased';
import { SEVEN_DAYS_TYPES } from '@/features/schedule/schedule.types';
import { useToast } from '@/components/Toast';
import { lookupAddress } from '@/lib/postal-code';

type MonthlyDayStatus = {
  hasExistingDeceased: boolean;
  currentMonthlyDay: number | null;
  monthlyVisitEnabled: boolean;
};

// 故人登録画面（PRD 4.4.2, 5.2.6）
export default function DeceasedNewPage() {
  const router = useRouter();
  const params = useParams();
  const parishionerId = params.id as string;

  const { showToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [monthlyDayStatus, setMonthlyDayStatus] = useState<MonthlyDayStatus | null>(null);
  const [showMonthlyDayConfirm, setShowMonthlyDayConfirm] = useState(false);
  const [pendingData, setPendingData] = useState<CreateDeceasedFormData | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateDeceasedFormData>({
    resolver: zodResolver(createDeceasedSchema),
    defaultValues: {
      performShonichi: true,
      performFutananoka: true,
      performMinanoka: true,
      performYonanoka: true,
      performItsunanoka: true,
      performMunanoka: true,
      performNanananoka: true,
      performHyakkaichi: true,
      nenka1st: true,
      nenka3rd: true,
      nenka7th: true,
      nenka13th: true,
      nenka17th: true,
      nenka23rd: true,
      nenka27th: true,
      nenka33rd: true,
      nenka50th: true,
    },
  });

  // 月参り日ステータスを取得
  useEffect(() => {
    fetch(`/api/parishioner/${parishionerId}/deceased`)
      .then((res) => res.json())
      .then((data) => {
        if (data.monthlyDayStatus) {
          setMonthlyDayStatus(data.monthlyDayStatus);
        }
      })
      .catch(() => {});
  }, [parishionerId]);

  // カタカナ→ひらがな自動変換
  const secularNameKanaValue = watch('secularNameKana');
  useEffect(() => {
    if (secularNameKanaValue && isKatakana(secularNameKanaValue)) {
      setValue('secularNameKana', toHiragana(secularNameKanaValue));
    }
  }, [secularNameKanaValue, setValue]);

  // 墓の住所・霊園名を監視（Googleマップボタン表示用）
  const graveAddressValue = watch('graveAddress');
  const graveCemeteryNameValue = watch('graveCemeteryName');

  /** 墓のGoogleマップURL生成 */
  function getGraveMapUrl(): string | null {
    const address = graveAddressValue?.trim();
    const cemetery = graveCemeteryNameValue?.trim();
    if (address && cemetery) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address} ${cemetery}`)}`;
    }
    if (address) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    }
    if (cemetery) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cemetery)}`;
    }
    return null;
  }

  /** 墓の郵便番号から住所を検索 */
  const handleGravePostalCodeLookup = async () => {
    const postalCode = watch('gravePostalCode');
    if (!postalCode) {
      showToast('墓の郵便番号を入力してください', 'error');
      return;
    }
    setIsLookingUp(true);
    try {
      const address = await lookupAddress(postalCode);
      if (address) {
        setValue('graveAddress', address, { shouldValidate: true });
        showToast('墓の住所を自動入力しました');
      } else {
        showToast('該当する住所が見つかりませんでした', 'error');
      }
    } finally {
      setIsLookingUp(false);
    }
  };

  const submitDeceased = useCallback(async (data: CreateDeceasedFormData, updateMonthlyDay: boolean) => {
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/parishioner/${parishionerId}/deceased`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, updateMonthlyDay }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        showToast(errorData.error || '登録に失敗しました', 'error');
        return;
      }

      showToast('故人を登録しました');
      router.push(`/parishioner/${parishionerId}`);
    } catch {
      showToast('通信エラーが発生しました', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [parishionerId, router]);

  const onSubmit = async (data: CreateDeceasedFormData) => {
    // 2人目以降の故人で、既に月参り日が設定済みの場合 → 確認ダイアログ表示
    if (
      monthlyDayStatus?.hasExistingDeceased &&
      monthlyDayStatus.currentMonthlyDay !== null &&
      data.deathDate
    ) {
      const newDay = new Date(data.deathDate).getDate();
      if (newDay !== monthlyDayStatus.currentMonthlyDay) {
        setPendingData(data);
        setShowMonthlyDayConfirm(true);
        return;
      }
    }

    await submitDeceased(data, false);
  };

  const handleMonthlyDayConfirm = async (updateDay: boolean) => {
    setShowMonthlyDayConfirm(false);
    if (pendingData) {
      await submitDeceased(pendingData, updateDay);
      setPendingData(null);
    }
  };

  const deathDateValue = watch('deathDate');
  const newDeathDay = deathDateValue ? new Date(deathDateValue).getDate() : null;

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/parishioner/[id]/deceased/new', { id: parishionerId })} />
      <h1 className="mt-2 text-2xl font-bold">故人登録</h1>

      <div className="mt-4 max-w-lg rounded-lg bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">基本情報</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">
                俗名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('secularName')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.secularName && (
                <p className="mt-1 text-sm text-red-500">{errors.secularName.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                俗名ふりがな <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('secularNameKana')}
                placeholder="ひらがなで入力"
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.secularNameKana && (
                <p className="mt-1 text-sm text-red-500">{errors.secularNameKana.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                法名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('buddhistName')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.buddhistName && (
                <p className="mt-1 text-sm text-red-500">{errors.buddhistName.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                命日 <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...register('deathDate')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.deathDate && (
                <p className="mt-1 text-sm text-red-500">{errors.deathDate.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                性別 <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-4">
                <label className="flex items-center gap-1">
                  <input type="radio" value="male" {...register('gender')} />
                  男性
                </label>
                <label className="flex items-center gap-1">
                  <input type="radio" value="female" {...register('gender')} />
                  女性
                </label>
                <label className="flex items-center gap-1">
                  <input type="radio" value="other" {...register('gender')} />
                  その他
                </label>
              </div>
              {errors.gender && (
                <p className="mt-1 text-sm text-red-500">{errors.gender.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">生年月日</label>
              <input
                type="date"
                {...register('birthDate')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">墓の情報</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">墓の郵便番号</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  {...register('gravePostalCode')}
                  placeholder="例: 123-4567"
                  className="flex-1 rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleGravePostalCodeLookup}
                  disabled={isLookingUp}
                  className="whitespace-nowrap rounded border px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                >
                  {isLookingUp ? '検索中...' : '住所検索'}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">墓の住所</label>
              <input
                type="text"
                {...register('graveAddress')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">霊園名</label>
              <input
                type="text"
                {...register('graveCemeteryName')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {getGraveMapUrl() && (
              <div>
                <a
                  href={getGraveMapUrl()!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded border px-3 py-2 text-sm text-green-600 hover:bg-green-50"
                >
                  Googleマップで開く
                </a>
              </div>
            )}
          </fieldset>

          <fieldset className="space-y-6">
            <legend className="text-lg font-semibold">法要設定</legend>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  SEVEN_DAYS_TYPES.forEach((t) =>
                    setValue(t.field as keyof CreateDeceasedFormData, true),
                  );
                  setValue('performHyakkaichi', true);
                  NENKA_TYPES.forEach((nt) =>
                    setValue(nt.field as keyof CreateDeceasedFormData, true),
                  );
                }}
                className="rounded border px-3 py-1 text-xs text-gray-600 hover:bg-gray-100"
              >
                すべてON
              </button>
              <button
                type="button"
                onClick={() => {
                  SEVEN_DAYS_TYPES.forEach((t) =>
                    setValue(t.field as keyof CreateDeceasedFormData, false),
                  );
                  setValue('performHyakkaichi', false);
                  NENKA_TYPES.forEach((nt) =>
                    setValue(nt.field as keyof CreateDeceasedFormData, false),
                  );
                }}
                className="rounded border px-3 py-1 text-xs text-gray-600 hover:bg-gray-100"
              >
                すべてOFF
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SEVEN_DAYS_TYPES.map((t) => (
                <label key={t.type} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    {...register(t.field as keyof CreateDeceasedFormData)}
                  />
                  <span className="text-sm">{t.label}</span>
                </label>
              ))}
            </div>

            <label className="flex items-center gap-2">
              <input type="checkbox" {...register('performHyakkaichi')} />
              <span className="text-sm">百箇日</span>
            </label>

            <div className="grid grid-cols-3 gap-2">
              {NENKA_TYPES.map((nt) => (
                <label key={nt.value} className="flex items-center gap-1 text-sm">
                  <input
                    type="checkbox"
                    {...register(nt.field as keyof CreateDeceasedFormData)}
                  />
                  {nt.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label className="mb-1 block text-sm font-medium">備考</label>
            <textarea
              {...register('memo')}
              rows={3}
              className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <p className="text-xs text-gray-500">
            ※登録完了時、選択された法要のスケジュールが自動生成されます。
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => router.push(`/parishioner/${parishionerId}`)}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSubmitting || showMonthlyDayConfirm}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? '登録中...' : '登録'}
            </button>
          </div>
        </form>
      </div>

      {/* 月参り日変更確認モーダル（PRD 4.5.5: 2人目以降の故人） */}
      {showMonthlyDayConfirm && monthlyDayStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <p className="text-lg font-semibold text-gray-900">月参り日の確認</p>
            <p className="mt-2 text-sm text-gray-700">
              現在の月参り日は毎月{monthlyDayStatus.currentMonthlyDay}日です。
              新しい故人の命日（{newDeathDay}日）に変更しますか？
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleMonthlyDayConfirm(false)}
                disabled={isSubmitting}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-100 disabled:opacity-50"
              >
                変更しない（{monthlyDayStatus.currentMonthlyDay}日のまま）
              </button>
              <button
                type="button"
                onClick={() => handleMonthlyDayConfirm(true)}
                disabled={isSubmitting}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {newDeathDay}日に変更する
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
