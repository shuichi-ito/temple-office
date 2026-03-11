'use client';

import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useParams } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { toDateInputString } from '@/lib/date-utils';
import {
  createDeceasedSchema,
  type CreateDeceasedFormData,
  NENKA_TYPES,
} from '@/features/deceased';
import { SEVEN_DAYS_TYPES } from '@/features/schedule/schedule.types';
import { useToast } from '@/components/Toast';
import { lookupAddress } from '@/lib/postal-code';
import { getGraveMapUrl } from '@/lib/google-maps';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { inputStyles, preventEnterSubmit } from '@/components/ui/FormField';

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
  const [showMonthlyVisitConfirm, setShowMonthlyVisitConfirm] = useState(false);
  const [pendingData, setPendingData] = useState<CreateDeceasedFormData | null>(null);
  const [pendingEnableMonthlyVisit, setPendingEnableMonthlyVisit] = useState<boolean | null>(null);
  // 適用開始日モーダル（月忌日変更時）
  const [showRescheduleFromDialog, setShowRescheduleFromDialog] = useState(false);
  const [rescheduleFrom, setRescheduleFrom] = useState('');
  const [pendingUpdateMonthlyDay, setPendingUpdateMonthlyDay] = useState(false);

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

  const submitDeceased = useCallback(async (
    data: CreateDeceasedFormData,
    updateMonthlyDay: boolean,
    enableMonthlyVisit: boolean,
    rescheduleFromDate?: string,
  ) => {
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/parishioner/${parishionerId}/deceased`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, updateMonthlyDay, enableMonthlyVisit, rescheduleFrom: rescheduleFromDate }),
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
    // 月参りが無効の門徒 → 月参り有効化の確認ダイアログを表示
    if (monthlyDayStatus?.monthlyVisitEnabled === false && data.deathDate) {
      setPendingData(data);
      setShowMonthlyVisitConfirm(true);
      return;
    }

    // 2人目以降の故人で、既に月参り日が設定済みの場合 → 月参り日変更の確認ダイアログ表示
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

    await submitDeceased(data, false, true);
  };

  // 月参り有効化確認ダイアログのハンドラ
  const handleMonthlyVisitConfirm = async (enable: boolean) => {
    setShowMonthlyVisitConfirm(false);
    if (!pendingData) return;

    // 2人目以降で月忌日が設定済み・命日と異なる場合 → 月忌日変更確認ダイアログも表示
    if (
      monthlyDayStatus?.hasExistingDeceased &&
      monthlyDayStatus.currentMonthlyDay !== null &&
      pendingData.deathDate
    ) {
      const newDay = new Date(pendingData.deathDate).getDate();
      if (newDay !== monthlyDayStatus.currentMonthlyDay) {
        setPendingEnableMonthlyVisit(enable);
        setShowMonthlyDayConfirm(true);
        return;
      }
    }

    await submitDeceased(pendingData, false, enable);
    setPendingData(null);
  };

  // 月参り日変更確認ダイアログのハンドラ（2人目以降）
  const handleMonthlyDayConfirm = async (updateDay: boolean) => {
    setShowMonthlyDayConfirm(false);
    if (!pendingData) return;

    if (updateDay) {
      // 月忌日を変更する → 適用開始日モーダルを表示
      setPendingUpdateMonthlyDay(true);
      setRescheduleFrom(toDateInputString());
      setShowRescheduleFromDialog(true);
    } else {
      // 変更しない → そのまま登録
      const enableVisit =
        pendingEnableMonthlyVisit !== null ? pendingEnableMonthlyVisit : true;
      await submitDeceased(pendingData, false, enableVisit);
      setPendingData(null);
      setPendingEnableMonthlyVisit(null);
    }
  };

  // 適用開始日モーダルのハンドラ
  const handleRescheduleFromConfirm = async () => {
    setShowRescheduleFromDialog(false);
    if (pendingData && rescheduleFrom) {
      const enableVisit =
        pendingEnableMonthlyVisit !== null ? pendingEnableMonthlyVisit : true;
      await submitDeceased(pendingData, pendingUpdateMonthlyDay, enableVisit, rescheduleFrom);
      setPendingData(null);
      setPendingEnableMonthlyVisit(null);
      setPendingUpdateMonthlyDay(false);
    }
  };

  const deathDateValue = watch('deathDate');
  const newDeathDay = deathDateValue ? new Date(deathDateValue).getDate() : null;

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/parishioner/[id]/deceased/new', { id: parishionerId })} />
      <h1 className="mt-2 text-2xl font-bold">故人登録</h1>

      <Card variant="form">
        <form onSubmit={handleSubmit(onSubmit)} onKeyDown={preventEnterSubmit} className="space-y-6">
          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">基本情報</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">
                俗名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('secularName')}
                className={inputStyles}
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
                className={inputStyles}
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
                className={inputStyles}
              />
              {errors.buddhistName && (
                <p className="mt-1 text-sm text-red-500">{errors.buddhistName.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">門徒との続柄</label>
              <input
                type="text"
                {...register('relationship')}
                placeholder="例: 父、母、祖父"
                className={inputStyles}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                命日 <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...register('deathDate')}
                className={inputStyles}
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
                className={inputStyles}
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
                className={inputStyles}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">霊園名</label>
              <input
                type="text"
                {...register('graveCemeteryName')}
                className={inputStyles}
              />
            </div>

            {getGraveMapUrl(graveAddressValue, graveCemeteryNameValue) && (
              <div>
                <a
                  href={getGraveMapUrl(graveAddressValue, graveCemeteryNameValue)!}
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
              className={inputStyles}
            />
          </div>

          <p className="text-xs text-gray-500">
            ※登録完了時、選択された法要のスケジュールが自動生成されます。
          </p>

          <div className="flex gap-3">
            <Button
              type="button"
              onClick={() => router.push(`/parishioner/${parishionerId}`)}
              variant="secondary"
            >
              キャンセル
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || showMonthlyDayConfirm || showMonthlyVisitConfirm}
              variant="primary"
            >
              {isSubmitting ? '登録中...' : '登録'}
            </Button>
          </div>
        </form>
      </Card>

      {/* 月参り有効化確認モーダル（月参りが無効の門徒に故人登録する場合） */}
      <Modal
        open={showMonthlyVisitConfirm}
        onClose={() => {
          setShowMonthlyVisitConfirm(false);
          setPendingData(null);
        }}
        maxWidth="md"
      >
        <p className="text-lg font-semibold text-gray-900">月参り設定の確認</p>
        <p className="mt-2 text-sm text-gray-700">
          現在この門徒の月参りは無効になっています。月参りを有効に変更しますか？
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            type="button"
            onClick={() => {
              setShowMonthlyVisitConfirm(false);
              setPendingData(null);
            }}
            disabled={isSubmitting}
            variant="secondary"
          >
            キャンセル
          </Button>
          <Button
            type="button"
            onClick={() => handleMonthlyVisitConfirm(false)}
            disabled={isSubmitting}
            variant="secondary"
          >
            無効のまま登録
          </Button>
          <Button
            type="button"
            onClick={() => handleMonthlyVisitConfirm(true)}
            disabled={isSubmitting}
            variant="primary"
          >
            有効にして登録
          </Button>
        </div>
      </Modal>

      {/* 月参り日変更確認モーダル（PRD 4.5.5: 2人目以降の故人） */}
      <Modal
        open={showMonthlyDayConfirm && !!monthlyDayStatus}
        onClose={() => {
          setShowMonthlyDayConfirm(false);
          setPendingData(null);
          setPendingEnableMonthlyVisit(null);
        }}
        maxWidth="md"
      >
        {monthlyDayStatus && (
          <>
            <p className="text-lg font-semibold text-gray-900">月参り日の確認</p>
            <p className="mt-2 text-sm text-gray-700">
              現在の門徒の月参り日は毎月{monthlyDayStatus.currentMonthlyDay}日です。
              新しい故人の命日（{newDeathDay}日）に変更しますか？
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                onClick={() => {
                  setShowMonthlyDayConfirm(false);
                  setPendingData(null);
                  setPendingEnableMonthlyVisit(null);
                }}
                disabled={isSubmitting}
                variant="secondary"
              >
                キャンセル
              </Button>
              <Button
                type="button"
                onClick={() => handleMonthlyDayConfirm(false)}
                disabled={isSubmitting}
                variant="secondary"
              >
                変更しない（{monthlyDayStatus.currentMonthlyDay}日のまま）
              </Button>
              <Button
                type="button"
                onClick={() => handleMonthlyDayConfirm(true)}
                disabled={isSubmitting}
                variant="primary"
              >
                {newDeathDay}日に変更する
              </Button>
            </div>
          </>
        )}
      </Modal>

      {/* 適用開始日モーダル（月忌日変更時のスケジュール再生成開始日を指定） */}
      <Modal
        open={showRescheduleFromDialog}
        onClose={() => {
          setShowRescheduleFromDialog(false);
          setPendingData(null);
          setPendingEnableMonthlyVisit(null);
          setPendingUpdateMonthlyDay(false);
        }}
      >
        <h2 className="text-lg font-bold">適用開始日の指定</h2>
        <p className="mt-2 text-sm text-gray-600">
          月忌日の変更を適用する開始日を指定してください。指定日以降のスケジュールが新しい月忌日で再生成されます。
        </p>
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700">適用開始日</label>
          <input
            type="date"
            value={rescheduleFrom}
            onChange={(e) => setRescheduleFrom(e.target.value)}
            className="mt-1 w-full rounded border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="mt-4 flex gap-3">
          <Button
            type="button"
            onClick={() => {
              setShowRescheduleFromDialog(false);
              setPendingData(null);
              setPendingEnableMonthlyVisit(null);
              setPendingUpdateMonthlyDay(false);
            }}
            variant="secondary"
            className="flex-1"
          >
            キャンセル
          </Button>
          <Button
            type="button"
            onClick={handleRescheduleFromConfirm}
            disabled={!rescheduleFrom || isSubmitting}
            variant="primary"
            className="flex-1"
          >
            {isSubmitting ? '登録中...' : '再生成して登録'}
          </Button>
        </div>
      </Modal>
    </>
  );
}
