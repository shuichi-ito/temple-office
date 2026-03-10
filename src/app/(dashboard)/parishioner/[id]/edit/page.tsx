'use client';

import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useParams } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { toDateInputString } from '@/lib/date-utils';
import { createParishionerSchema, type CreateParishionerFormData } from '@/features/parishioner';
import { useToast } from '@/components/Toast';
import { getAddressMapUrl } from '@/lib/google-maps';
import { lookupAddress, validatePostalCode } from '@/lib/postal-code';

// 門徒編集画面（PRD 4.3.3）
// 月忌日変更時はスケジュール再生成の運用開始日を指定
export default function ParishionerEditPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showToast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // 月忌日変更検出用: 初期ロード時の月忌日を保持
  const originalMemorialDayRef = useRef<number | null>(null);
  // 月参り有効変更検出用: 初期ロード時の月参り有効を保持
  const originalVisitEnabledRef = useRef<boolean>(false);
  // 楽観的ロック用: データ取得時の updatedAt を保持
  const updatedAtRef = useRef<string>('');
  // 名前変更検出用: 初期ロード時の姓・名を保持
  const originalNameRef = useRef<{ familyName: string; givenName: string }>({ familyName: '', givenName: '' });

  // 続柄確認モーダル用
  type DeceasedRelationship = { id: string; secularName: string; relationship: string };
  const [showRelationshipModal, setShowRelationshipModal] = useState(false);
  const [deceasedRelationships, setDeceasedRelationships] = useState<DeceasedRelationship[]>([]);
  const [isUpdatingRelationships, setIsUpdatingRelationships] = useState(false);

  // 月忌日変更確認ダイアログ
  const [showVisitOffConfirm, setShowVisitOffConfirm] = useState(false);
  const [visitEndDate, setVisitEndDate] = useState('');
  const [showVisitOnConfirm, setShowVisitOnConfirm] = useState(false);
  const [visitStartDate, setVisitStartDate] = useState('');
  const [showRescheduleDialog, setShowRescheduleDialog] = useState(false);
  const [rescheduleFrom, setRescheduleFrom] = useState('');
  const pendingSubmitData = useRef<CreateParishionerFormData | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<CreateParishionerFormData>({
    resolver: zodResolver(createParishionerSchema),
  });

  // 既存データを取得してフォームにセット
  useEffect(() => {
    fetch(`/api/parishioner/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('門徒の取得に失敗しました');
        return res.json();
      })
      .then((data) => {
        const p = data.parishioner;
        originalMemorialDayRef.current = p.monthlyMemorialDay;
        originalVisitEnabledRef.current = p.monthlyVisitEnabled;
        updatedAtRef.current = p.updatedAt;
        originalNameRef.current = { familyName: p.familyName, givenName: p.givenName || '' };
        reset({
          familyName: p.familyName,
          familyNameKana: p.familyNameKana,
          givenName: p.givenName || '',
          givenNameKana: p.givenNameKana || '',
          postalCode: p.postalCode || '',
          address: p.address,
          phoneNumber: p.phoneNumber || '',
          successorName: p.successorName || '',
          successorPhone: p.successorPhone || '',
          monthlyMemorialDay: p.monthlyMemorialDay ?? undefined,
          monthlyVisitEnabled: p.monthlyVisitEnabled,
          isShared: p.isShared,
          memo: p.memo || '',
        });
        setLoading(false);
      })
      .catch((e) => {
        showToast(e.message, 'error');
        setLoading(false);
      });
  }, [id, reset]);

  // カタカナ→ひらがな自動変換（姓ふりがな）
  const familyNameKanaValue = watch('familyNameKana');
  useEffect(() => {
    if (familyNameKanaValue && isKatakana(familyNameKanaValue)) {
      setValue('familyNameKana', toHiragana(familyNameKanaValue));
    }
  }, [familyNameKanaValue, setValue]);

  // カタカナ→ひらがな自動変換（名ふりがな）
  const givenNameKanaValue = watch('givenNameKana');
  useEffect(() => {
    if (givenNameKanaValue && isKatakana(givenNameKanaValue)) {
      setValue('givenNameKana', toHiragana(givenNameKanaValue));
    }
  }, [givenNameKanaValue, setValue]);

  // 住所フィールドの値を監視（Googleマップボタン表示用）
  const addressValue = watch('address');

  /** 郵便番号から住所を検索 */
  const handlePostalCodeLookup = async () => {
    const postalCode = watch('postalCode');
    if (!postalCode) {
      showToast('郵便番号を入力してください', 'error');
      return;
    }
    setIsLookingUp(true);
    try {
      const address = await lookupAddress(postalCode);
      if (address) {
        setValue('address', address, { shouldValidate: true });
        showToast('住所を自動入力しました');
      } else {
        showToast('該当する住所が見つかりませんでした', 'error');
      }
    } finally {
      setIsLookingUp(false);
    }
  };

  /** 月忌日が変更されたかどうか判定 */
  function isMemorialDayChanged(data: CreateParishionerFormData): boolean {
    const newDay = data.monthlyMemorialDay || null;
    return newDay !== originalMemorialDayRef.current;
  }

  /** 郵便番号の存在チェック（入力されている場合のみ） */
  async function checkPostalCode(postalCode?: string): Promise<boolean> {
    if (!postalCode) return true; // 未入力はスキップ（任意フィールド）
    const result = await validatePostalCode(postalCode);
    if (result === null) return true; // API障害時はスキップ（更新を妨げない）
    if (result === false) {
      setError('postalCode', { message: '入力された郵便番号は存在しません' });
      setFocus('postalCode');
      return false;
    }
    return true;
  }

  /** API 呼び出し（月忌日変更時のスケジュール再生成オプション付き） */
  async function submitToApi(
    data: CreateParishionerFormData,
    rescheduleFromDate?: string,
    monthlyVisitStartDate?: string,
    monthlyVisitEndDate?: string,
  ) {
    setIsSubmitting(true);

    // 郵便番号の存在チェック
    const postalCodeValid = await checkPostalCode(data.postalCode);
    if (!postalCodeValid) {
      setIsSubmitting(false);
      return;
    }

    const payload: Record<string, unknown> = {
      ...data,
      monthlyMemorialDay: data.monthlyMemorialDay || null,
      givenNameKana: data.givenNameKana || undefined,
      updatedAt: updatedAtRef.current,
    };

    // 「指定日以降すべて変更」の場合、運用開始日を送信
    if (rescheduleFromDate) {
      payload.rescheduleFrom = rescheduleFromDate;
    }

    // 月参りOFF→ON時の開始日を送信
    if (monthlyVisitStartDate) {
      payload.monthlyVisitStartDate = monthlyVisitStartDate;
    }

    // 月参りON→OFF時の終了日を送信
    if (monthlyVisitEndDate) {
      payload.monthlyVisitEndDate = monthlyVisitEndDate;
    }

    try {
      const res = await fetch(`/api/parishioner/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json();
        showToast(errorData.error || '更新に失敗しました', 'error');
        return;
      }

      showToast('門徒情報を更新しました');

      // 名前が変更された場合、故人の続柄確認モーダルを表示
      const nameChanged =
        data.familyName !== originalNameRef.current.familyName ||
        (data.givenName || '') !== originalNameRef.current.givenName;
      if (nameChanged) {
        try {
          const deceasedRes = await fetch(`/api/parishioner/${id}/deceased`);
          if (deceasedRes.ok) {
            const deceasedData = await deceasedRes.json();
            const deceasedList = deceasedData.deceased;
            if (deceasedList && deceasedList.length > 0) {
              setDeceasedRelationships(
                deceasedList.map((d: { id: string; secularName: string; relationship: string | null }) => ({
                  id: d.id,
                  secularName: d.secularName,
                  relationship: d.relationship || '',
                }))
              );
              setShowRelationshipModal(true);
              return; // モーダル表示中は遷移しない
            }
          }
        } catch { /* 故人取得失敗時は続柄確認をスキップ */ }
      }

      router.push(`/parishioner/${id}`);
    } catch {
      showToast('通信エラーが発生しました', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  const onSubmit = async (data: CreateParishionerFormData) => {
    // 月参りON→OFFの場合は終了日指定ダイアログを表示
    if (originalVisitEnabledRef.current && !data.monthlyVisitEnabled) {
      pendingSubmitData.current = data;
      setVisitEndDate(toDateInputString());
      setShowVisitOffConfirm(true);
      return;
    }

    // 月参りOFF→ONの場合は開始日指定ダイアログを表示
    if (!originalVisitEnabledRef.current && data.monthlyVisitEnabled) {
      pendingSubmitData.current = data;
      setVisitStartDate(toDateInputString());
      setShowVisitOnConfirm(true);
      return;
    }

    // 月忌日が変更され、かつ月参りが有効な場合 → 確認ダイアログ表示
    if (isMemorialDayChanged(data) && data.monthlyMemorialDay) {
      pendingSubmitData.current = data;
      setRescheduleFrom(toDateInputString());
      setShowRescheduleDialog(true);
      return;
    }

    await submitToApi(data);
  };

  /** ダイアログ: 月参りOFF→ON — 開始日を指定して有効化 */
  const handleVisitOnConfirm = async () => {
    setShowVisitOnConfirm(false);
    if (pendingSubmitData.current && visitStartDate) {
      await submitToApi(pendingSubmitData.current, undefined, visitStartDate);
    }
  };

  /** ダイアログ: スケジュール再生成して更新 */
  const handleReschedule = async () => {
    setShowRescheduleDialog(false);
    if (pendingSubmitData.current && rescheduleFrom) {
      await submitToApi(pendingSubmitData.current, rescheduleFrom);
    }
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/parishioner/[id]/edit', { id })} />
      <h1 className="mt-2 text-2xl font-bold">門徒編集</h1>

      <div className="mt-4 max-w-lg rounded-lg bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">基本情報</legend>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  姓 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register('familyName')}
                  className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
                {errors.familyName && (
                  <p className="mt-1 text-sm text-red-500">{errors.familyName.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">名</label>
                <input
                  type="text"
                  {...register('givenName')}
                  className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  姓ふりがな <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register('familyNameKana')}
                  placeholder="ひらがなで入力"
                  className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
                {errors.familyNameKana && (
                  <p className="mt-1 text-sm text-red-500">{errors.familyNameKana.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">名ふりがな</label>
                <input
                  type="text"
                  {...register('givenNameKana')}
                  placeholder="ひらがなで入力"
                  className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
                {errors.givenNameKana && (
                  <p className="mt-1 text-sm text-red-500">{errors.givenNameKana.message}</p>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">連絡先</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">郵便番号</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  {...register('postalCode')}
                  placeholder="例: 123-4567"
                  className="flex-1 rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handlePostalCodeLookup}
                  disabled={isLookingUp}
                  className="whitespace-nowrap rounded border px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                >
                  {isLookingUp ? '検索中...' : '住所検索'}
                </button>
              </div>
              {errors.postalCode && (
                <p className="mt-1 text-sm text-red-500">{errors.postalCode.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                住所 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('address')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.address && (
                <p className="mt-1 text-sm text-red-500">{errors.address.message}</p>
              )}
              {addressValue && (
                <div className="mt-2">
                  <a
                    href={getAddressMapUrl(addressValue)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border px-3 py-2 text-sm text-green-600 hover:bg-green-50"
                  >
                    Googleマップで開く
                  </a>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">電話番号</label>
              <input
                type="text"
                {...register('phoneNumber')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">月参り設定</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">月忌日</label>
              <select
                {...register('monthlyMemorialDay', { valueAsNumber: true })}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              >
                <option value="">なし</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    毎月{d}日
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-2">
                <input type="checkbox" {...register('monthlyVisitEnabled')} />
                <span className="text-sm">月参り有効</span>
              </label>
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">継承者情報</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">継承者名</label>
              <input
                type="text"
                {...register('successorName')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">継承者電話番号</label>
              <input
                type="text"
                {...register('successorPhone')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">その他</legend>

            <div>
              <label className="flex items-center gap-2">
                <input type="checkbox" {...register('isShared')} />
                <span className="text-sm">他の寺院と共有する</span>
              </label>
              <p className="mt-1 text-xs text-gray-500">
                有効にすると、他の寺院からもこの門徒を閲覧・編集できます
              </p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">備考</label>
              <textarea
                {...register('memo')}
                rows={3}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </fieldset>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => router.push(`/parishioner/${id}`)}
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

      {/* 月参りOFF→ON 開始日指定ダイアログ */}
      {showVisitOnConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-sm rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-bold">月参りの有効化</h2>
            <p className="mt-2 text-sm text-gray-600">
              月参りを有効にします。スケジュールの開始日を指定してください。
            </p>
            {pendingSubmitData.current && isMemorialDayChanged(pendingSubmitData.current) && pendingSubmitData.current.monthlyMemorialDay && (
              <p className="mt-2 rounded bg-blue-50 px-3 py-2 text-sm text-blue-700">
                ※ 月忌日{pendingSubmitData.current.monthlyMemorialDay}日で新しいスケジュールが作成されます。
              </p>
            )}
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700">開始日</label>
              <input
                type="date"
                value={visitStartDate}
                onChange={(e) => setVisitStartDate(e.target.value)}
                className="mt-1 w-full rounded border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setShowVisitOnConfirm(false)}
                className="flex-1 rounded border px-3 py-2 text-sm hover:bg-gray-100"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleVisitOnConfirm}
                disabled={!visitStartDate || isSubmitting}
                className="flex-1 rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmitting ? '更新中...' : '有効にして更新'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 月参りOFF確認ダイアログ */}
      {showVisitOffConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-sm rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-bold">月参りの無効化</h2>
            <p className="mt-2 text-sm text-gray-600">
              月参りを無効にします。スケジュールの終了日を指定してください。指定日以降のスケジュールが生成されなくなります。
            </p>
            {pendingSubmitData.current && isMemorialDayChanged(pendingSubmitData.current) && (
              <p className="mt-2 rounded bg-blue-50 px-3 py-2 text-sm text-blue-700">
                ※ 月忌日も{originalMemorialDayRef.current ?? 'なし'}日から{pendingSubmitData.current.monthlyMemorialDay ? `${pendingSubmitData.current.monthlyMemorialDay}日` : 'なし'}に変更されます。
              </p>
            )}
            <div className="mt-3">
              <label className="block text-sm font-medium text-gray-700">終了日</label>
              <input
                type="date"
                value={visitEndDate}
                onChange={(e) => setVisitEndDate(e.target.value)}
                className="mt-1 w-full rounded border px-3 py-2"
              />
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setShowVisitOffConfirm(false)}
                className="flex-1 rounded border px-3 py-2 text-sm hover:bg-gray-100"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowVisitOffConfirm(false);
                  if (pendingSubmitData.current && visitEndDate) {
                    await submitToApi(pendingSubmitData.current, undefined, undefined, visitEndDate);
                  }
                }}
                disabled={isSubmitting || !visitEndDate}
                className="flex-1 rounded bg-orange-600 px-3 py-2 text-sm text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {isSubmitting ? '更新中...' : '無効にして更新'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 続柄確認モーダル（門徒名変更時に故人との続柄を更新） */}
      {showRelationshipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-bold">故人との続柄の確認</h2>
            <p className="mt-2 text-sm text-gray-600">
              門徒名が変更されました。故人との続柄を確認・更新してください。
            </p>
            <div className="mt-4 space-y-3">
              {deceasedRelationships.map((d, i) => (
                <div key={d.id} className="flex items-center gap-3">
                  <span className="min-w-[5rem] text-sm font-medium">{d.secularName}</span>
                  <input
                    type="text"
                    value={d.relationship}
                    onChange={(e) => {
                      const updated = [...deceasedRelationships];
                      updated[i] = { ...d, relationship: e.target.value };
                      setDeceasedRelationships(updated);
                    }}
                    placeholder="例: 父、母、祖父"
                    className="flex-1 rounded border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowRelationshipModal(false);
                  router.push(`/parishioner/${id}`);
                }}
                className="flex-1 rounded border px-3 py-2 text-sm hover:bg-gray-100"
              >
                スキップ
              </button>
              <button
                type="button"
                disabled={isUpdatingRelationships}
                onClick={async () => {
                  setIsUpdatingRelationships(true);
                  try {
                    // 各故人の続柄を更新
                    for (const d of deceasedRelationships) {
                      await fetch(`/api/deceased/${d.id}`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ relationship: d.relationship || null }),
                      });
                    }
                    showToast('続柄を更新しました');
                  } catch {
                    showToast('続柄の更新に失敗しました', 'error');
                  } finally {
                    setIsUpdatingRelationships(false);
                    setShowRelationshipModal(false);
                    router.push(`/parishioner/${id}`);
                  }
                }}
                className="flex-1 rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isUpdatingRelationships ? '更新中...' : '更新'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 月忌日変更確認ダイアログ（PRD 4.3.3, 4.5.5） */}
      {showRescheduleDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-sm rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-bold">月参り日の変更</h2>
            <p className="mt-2 text-sm text-gray-600">
              月忌日が変更されました。指定日以降のスケジュールを新しい日付で再生成します。
            </p>
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700">運用開始日</label>
              <input
                type="date"
                value={rescheduleFrom}
                onChange={(e) => setRescheduleFrom(e.target.value)}
                className="mt-1 w-full rounded border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setShowRescheduleDialog(false)}
                className="flex-1 rounded border px-3 py-2 text-sm hover:bg-gray-100"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleReschedule}
                disabled={!rescheduleFrom || isSubmitting}
                className="flex-1 rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmitting ? '更新中...' : '再生成して更新'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
