'use client';

import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import {
  createDeceasedSchema,
  type CreateDeceasedFormData,
  NENKA_TYPES,
} from '@/features/deceased';
import { useToast } from '@/components/Toast';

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
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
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
      performSevenDays: false,
      performHyakkaichi: false,
      nenkaSettings: NENKA_TYPES.map((nt) => ({
        nenkaType: nt.value,
        isEnabled: false,
      })),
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

  const submitDeceased = useCallback(async (data: CreateDeceasedFormData, updateMonthlyDay: boolean) => {
    setIsSubmitting(true);
    setServerError('');

    try {
      const res = await fetch(`/api/parishioner/${parishionerId}/deceased`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, updateMonthlyDay }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setServerError(errorData.error || '登録に失敗しました');
        return;
      }

      showToast('故人を登録しました');
      router.push(`/parishioner/${parishionerId}`);
    } catch {
      setServerError('通信エラーが発生しました');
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
      <Link href={`/parishioner/${parishionerId}`} className="text-sm text-blue-600 hover:underline">
        ← 門徒詳細に戻る
      </Link>
      <h1 className="mt-2 text-2xl font-bold">故人登録</h1>

      <div className="mt-6 max-w-lg">
        {serverError && (
          <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {serverError}
          </div>
        )}

        {/* 月参り日変更確認ダイアログ（PRD 4.5.5: 2人目以降の故人） */}
        {showMonthlyDayConfirm && monthlyDayStatus && (
          <div className="mb-4 rounded border border-blue-300 bg-blue-50 p-4">
            <p className="text-sm font-medium text-blue-800">月参り日の確認</p>
            <p className="mt-1 text-sm text-blue-700">
              現在の月参り日は毎月{monthlyDayStatus.currentMonthlyDay}日です。
              新しい故人の命日（{newDeathDay}日）に変更しますか？
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => handleMonthlyDayConfirm(true)}
                disabled={isSubmitting}
                className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {newDeathDay}日に変更する
              </button>
              <button
                type="button"
                onClick={() => handleMonthlyDayConfirm(false)}
                disabled={isSubmitting}
                className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                変更しない（{monthlyDayStatus.currentMonthlyDay}日のまま）
              </button>
            </div>
          </div>
        )}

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
              <input
                type="text"
                {...register('gravePostalCode')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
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
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">法要設定</legend>

            <div>
              <label className="flex items-center gap-2">
                <input type="checkbox" {...register('performSevenDays')} />
                <span className="text-sm">初七日〜四十九日を実施する</span>
              </label>
            </div>

            <div>
              <label className="flex items-center gap-2">
                <input type="checkbox" {...register('performHyakkaichi')} />
                <span className="text-sm">百箇日を実施する</span>
              </label>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">年回設定</p>
              <div className="grid grid-cols-3 gap-2">
                {NENKA_TYPES.map((nt, index) => (
                  <label key={nt.value} className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      {...register(`nenkaSettings.${index}.isEnabled`)}
                    />
                    <input
                      type="hidden"
                      {...register(`nenkaSettings.${index}.nenkaType`)}
                      value={nt.value}
                    />
                    {nt.label}
                  </label>
                ))}
              </div>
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
              className="rounded border px-4 py-2 text-sm hover:bg-gray-50"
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
    </>
  );
}
