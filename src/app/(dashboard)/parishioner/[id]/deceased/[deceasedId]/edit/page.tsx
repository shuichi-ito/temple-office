'use client';

import { useState, useEffect, useRef } from 'react';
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

type CompletedCeremonyTypes = {
  completedNenkaTypes: string[];
  completedSevenDaysTypes: string[];
  isHyakkaichiCompleted: boolean;
};

// 故人編集画面（PRD 4.4.3）
// 編集は全フィールドを送るため createDeceasedSchema を使用
export default function DeceasedEditPage() {
  const router = useRouter();
  const params = useParams();
  const parishionerId = params.id as string;
  const deceasedId = params.deceasedId as string;

  const { showToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // 初期ロード時の法要設定を保持（変更検知用）
  const initialCeremonyRef = useRef<Record<string, boolean>>({});
  // 完了済み儀式種別（グレーアウト用）
  const completedRef = useRef<CompletedCeremonyTypes>({
    completedNenkaTypes: [], completedSevenDaysTypes: [], isHyakkaichiCompleted: false,
  });
  // 楽観的ロック用
  const updatedAtRef = useRef<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateDeceasedFormData>({
    resolver: zodResolver(createDeceasedSchema),
  });

  // 既存データを取得してフォームにセット
  useEffect(() => {
    fetch(`/api/deceased/${deceasedId}`)
      .then((res) => {
        if (!res.ok) throw new Error('故人の取得に失敗しました');
        return res.json();
      })
      .then((data) => {
        const d = data.deceased;

        // 初期値を保持（法要設定の変更検知用: 七日法要 + 百箇日 + 年回）
        const ceremonyInitial: Record<string, boolean> = {};
        for (const t of SEVEN_DAYS_TYPES) {
          ceremonyInitial[t.field] = !!d[t.field];
        }
        ceremonyInitial['performHyakkaichi'] = !!d.performHyakkaichi;
        for (const nt of NENKA_TYPES) {
          ceremonyInitial[nt.field] = !!d[nt.field];
        }
        initialCeremonyRef.current = ceremonyInitial;
        // 完了済み儀式種別を保存
        if (data.completedCeremonyTypes) {
          completedRef.current = data.completedCeremonyTypes;
        }
        updatedAtRef.current = d.updatedAt;

        reset({
          secularName: d.secularName,
          secularNameKana: d.secularNameKana,
          buddhistName: d.buddhistName,
          deathDate: d.deathDate ? d.deathDate.split('T')[0] : '',
          gender: d.gender,
          birthDate: d.birthDate ? d.birthDate.split('T')[0] : '',
          gravePostalCode: d.gravePostalCode || '',
          graveAddress: d.graveAddress || '',
          graveCemeteryName: d.graveCemeteryName || '',
          performShonichi: d.performShonichi,
          performFutananoka: d.performFutananoka,
          performMinanoka: d.performMinanoka,
          performYonanoka: d.performYonanoka,
          performItsunanoka: d.performItsunanoka,
          performMunanoka: d.performMunanoka,
          performNanananoka: d.performNanananoka,
          performHyakkaichi: d.performHyakkaichi,
          nenka1st: d.nenka1st,
          nenka3rd: d.nenka3rd,
          nenka7th: d.nenka7th,
          nenka13th: d.nenka13th,
          nenka17th: d.nenka17th,
          nenka23rd: d.nenka23rd,
          nenka27th: d.nenka27th,
          nenka33rd: d.nenka33rd,
          nenka50th: d.nenka50th,
          memo: d.memo || '',
        });
        setLoading(false);
      })
      .catch((e) => {
        showToast(e.message, 'error');
        setLoading(false);
      });
  }, [deceasedId, reset]);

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

  /** 法要設定（七日法要・百箇日・年回）が変更されたか判定 */
  function hasCeremonyChanged(data: CreateDeceasedFormData): boolean {
    const initial = initialCeremonyRef.current;
    // 七日法要
    for (const t of SEVEN_DAYS_TYPES) {
      if (!!data[t.field as keyof CreateDeceasedFormData] !== !!initial[t.field]) return true;
    }
    // 百箇日
    if (!!data.performHyakkaichi !== !!initial['performHyakkaichi']) return true;
    // 年回
    for (const nt of NENKA_TYPES) {
      if (!!data[nt.field as keyof CreateDeceasedFormData] !== !!initial[nt.field]) return true;
    }
    return false;
  }

  /** フォーム送信（法要設定変更時は自動でスケジュール同期） */
  const onSubmit = async (data: CreateDeceasedFormData) => {
    const ceremonyChanged = hasCeremonyChanged(data);
    await submitData(data, ceremonyChanged);
  };

  /** API にデータを送信 */
  async function submitData(data: CreateDeceasedFormData, regenerate: boolean) {
    setIsSubmitting(true);

    try {
      const body: Record<string, unknown> = { ...data, updatedAt: updatedAtRef.current };
      if (regenerate) {
        body.regenerateSchedules = true;
        body.effectiveFrom = toDateInputString();
      }

      const res = await fetch(`/api/deceased/${deceasedId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errorData = await res.json();
        showToast(errorData.error || '更新に失敗しました', 'error');
        return;
      }

      showToast('故人情報を更新しました');
      router.push(`/parishioner/${parishionerId}/deceased/${deceasedId}`);
    } catch {
      showToast('通信エラーが発生しました', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/parishioner/[id]/deceased/[deceasedId]/edit', { id: parishionerId, deceasedId })} />
      <h1 className="mt-2 text-2xl font-bold">故人編集</h1>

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
            <p className="text-xs text-gray-400">完了済みのスケジュールがある項目は変更できません</p>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SEVEN_DAYS_TYPES.map((t) => {
                const isLocked = completedRef.current.completedSevenDaysTypes.includes(t.type);
                return (
                  <label key={t.type} className={`flex items-center gap-2 ${isLocked ? 'cursor-not-allowed opacity-50' : ''}`}>
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      {...register(t.field as keyof CreateDeceasedFormData)}
                    />
                    <span className="text-sm">
                      {t.label}
                      {isLocked && <span className="ml-1 text-xs text-gray-400">（完了済み）</span>}
                    </span>
                  </label>
                );
              })}
            </div>

            {(() => {
              const isHLocked = completedRef.current.isHyakkaichiCompleted;
              return (
                <label className={`flex items-center gap-2 ${isHLocked ? 'cursor-not-allowed opacity-50' : ''}`}>
                  <input type="checkbox" disabled={isHLocked} {...register('performHyakkaichi')} />
                  <span className="text-sm">
                    百箇日
                    {isHLocked && <span className="ml-1 text-xs text-gray-400">（完了済み）</span>}
                  </span>
                </label>
              );
            })()}

            <div className="grid grid-cols-3 gap-2">
              {NENKA_TYPES.map((nt) => {
                const isLocked = completedRef.current.completedNenkaTypes.includes(nt.value);
                return (
                  <label key={nt.value} className={`flex items-center gap-1 text-sm ${isLocked ? 'cursor-not-allowed opacity-50' : ''}`}>
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      {...register(nt.field as keyof CreateDeceasedFormData)}
                    />
                    {nt.label}
                    {isLocked && <span className="ml-1 text-xs text-gray-400">（完了済み）</span>}
                  </label>
                );
              })}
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

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => router.push(`/parishioner/${parishionerId}/deceased/${deceasedId}`)}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? '更新中...' : '更新'}
            </button>
          </div>
        </form>
      </div>

    </>
  );
}
