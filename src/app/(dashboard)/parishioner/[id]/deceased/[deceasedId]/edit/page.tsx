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

type NenkaSetting = { nenkaType: string; isEnabled: boolean };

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

  // 再生成確認ダイアログ
  const [showRegenDialog, setShowRegenDialog] = useState(false);
  const [effectiveFrom, setEffectiveFrom] = useState(() => toDateInputString());
  const pendingDataRef = useRef<CreateDeceasedFormData | null>(null);

  // 初期ロード時の年回設定を保持（変更検知用）
  const initialNenkaRef = useRef<NenkaSetting[]>([]);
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
        // 年回設定: 既存の設定をマージ
        const nenkaSettings = NENKA_TYPES.map((nt) => {
          const existing = d.nenkaSettings?.find(
            (ns: { nenkaType: string; isEnabled: boolean }) => ns.nenkaType === nt.value
          );
          return {
            nenkaType: nt.value,
            isEnabled: existing ? existing.isEnabled : false,
          };
        });

        // 初期値を保持（年回設定の変更検知用）
        initialNenkaRef.current = nenkaSettings.map((ns) => ({ ...ns }));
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
          memo: d.memo || '',
          nenkaSettings,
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

  /** 年回設定が変更されたか判定 */
  function hasNenkaChanged(current: NenkaSetting[]): boolean {
    const initial = initialNenkaRef.current;
    if (initial.length !== current.length) return true;
    return current.some((ns, i) => ns.isEnabled !== initial[i].isEnabled);
  }

  /** フォーム送信（年回変更があれば確認ダイアログを表示） */
  const onSubmit = async (data: CreateDeceasedFormData) => {
    const nenkaChanged = data.nenkaSettings ? hasNenkaChanged(data.nenkaSettings) : false;

    if (nenkaChanged) {
      // 年回設定が変わった → 再生成確認ダイアログを表示
      pendingDataRef.current = data;
      setShowRegenDialog(true);
      return;
    }

    // 年回設定が変わっていない場合はそのまま送信
    await submitData(data, false);
  };

  /** 再生成なしで保存 */
  const handleSaveWithoutRegen = async () => {
    setShowRegenDialog(false);
    if (pendingDataRef.current) {
      await submitData(pendingDataRef.current, false);
    }
  };

  /** 再生成ありで保存 */
  const handleSaveWithRegen = async () => {
    setShowRegenDialog(false);
    if (pendingDataRef.current) {
      await submitData(pendingDataRef.current, true);
    }
  };

  /** API にデータを送信 */
  async function submitData(data: CreateDeceasedFormData, regenerate: boolean) {
    setIsSubmitting(true);

    try {
      const body: Record<string, unknown> = { ...data, updatedAt: updatedAtRef.current };
      if (regenerate) {
        body.regenerateSchedules = true;
        body.effectiveFrom = effectiveFrom;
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

      {/* 年回スケジュール再生成確認ダイアログ（PRD 4.4.3） */}
      {showRegenDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded bg-white p-6 shadow-lg">
            <h3 className="text-lg font-semibold">年回スケジュールの再生成</h3>
            <p className="mt-2 text-sm text-gray-600">
              年回設定が変更されました。指定日以降のスケジュールを再生成しますか？
            </p>
            <p className="mt-1 text-xs text-gray-400">
              完了済みのスケジュールは削除されません。
            </p>

            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium">再生成開始日</label>
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="w-full rounded border px-3 py-2 text-sm"
              />
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={handleSaveWithoutRegen}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
              >
                再生成しない
              </button>
              <button
                onClick={handleSaveWithRegen}
                disabled={isSubmitting}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmitting ? '処理中...' : '再生成する'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
