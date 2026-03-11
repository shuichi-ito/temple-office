'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { formatDate } from '@/lib/date-utils';
import { getGraveMapUrl } from '@/lib/google-maps';
import { SEVEN_DAYS_TYPES } from '@/features/schedule/schedule.types';
import { NENKA_TYPES } from '@/features/deceased';

type DeceasedDetail = {
  id: string;
  parishionerId: string;
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  relationship: string | null;
  deathDate: string;
  birthDate: string | null;
  gender: string;
  isActive: boolean;
  gravePostalCode: string | null;
  graveAddress: string | null;
  graveCemeteryName: string | null;
  performShonichi: boolean;
  performFutananoka: boolean;
  performMinanoka: boolean;
  performYonanoka: boolean;
  performItsunanoka: boolean;
  performMunanoka: boolean;
  performNanananoka: boolean;
  performHyakkaichi: boolean;
  nenka1st: boolean;
  nenka3rd: boolean;
  nenka7th: boolean;
  nenka13th: boolean;
  nenka17th: boolean;
  nenka23rd: boolean;
  nenka27th: boolean;
  nenka33rd: boolean;
  nenka50th: boolean;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
};

/** 性別の表示ラベル */
const genderLabels: Record<string, string> = {
  male: '男性',
  female: '女性',
  other: 'その他',
};

/** 享年計算 */
function calculateAge(birthDate: string, deathDate: string): number {
  const birth = new Date(birthDate);
  const death = new Date(deathDate);
  let age = death.getFullYear() - birth.getFullYear();
  const monthDiff = death.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && death.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

// 故人詳細画面（PRD 4.4.3）
export default function DeceasedDetailPage() {
  const router = useRouter();
  const params = useParams();
  const parishionerId = params.id as string;
  const deceasedId = params.deceasedId as string;
  const { showToast } = useToast();

  const [deceased, setDeceased] = useState<DeceasedDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/deceased/${deceasedId}`)
      .then((res) => {
        if (!res.ok) throw new Error('故人の取得に失敗しました');
        return res.json();
      })
      .then((data) => {
        setDeceased(data.deceased);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, [deceasedId]);

  const handleDelete = async () => {
    if (!deceased) return;
    if (!confirm(`「${deceased.secularName}」を削除しますか？`)) return;

    try {
      const res = await fetch(`/api/deceased/${deceasedId}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '削除に失敗しました');
      }
      showToast('故人情報を削除しました');
      router.push(`/parishioner/${parishionerId}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
    }
  };

  const handleToggleActive = async () => {
    if (!deceased) return;
    const newActive = !deceased.isActive;
    const action = newActive ? '有効化' : '無効化';
    if (!confirm(`「${deceased.secularName}」を${action}しますか？`)) return;

    try {
      const res = await fetch(`/api/deceased/${deceasedId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: newActive }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || `${action}に失敗しました`);
      }
      const data = await res.json();
      setDeceased(data.deceased);
      showToast(`故人を${action}しました`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
    }
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  if (error || !deceased) {
    return (
      <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
        {error || '故人が見つかりません'}
      </div>
    );
  }

  const deathDateStr = formatDate(deceased.deathDate);
  const birthDateStr = deceased.birthDate
    ? formatDate(deceased.birthDate)
    : null;
  const age = deceased.birthDate
    ? calculateAge(deceased.birthDate, deceased.deathDate)
    : null;
  const mapUrl = getGraveMapUrl(deceased.graveAddress, deceased.graveCemeteryName);

  const enabledNenka = NENKA_TYPES.filter(
    (t) => deceased[t.field as keyof DeceasedDetail] === true
  );

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/parishioner/[id]/deceased/[deceasedId]', { id: parishionerId, deceasedId })} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          故人詳細: {deceased.secularName}
          {!deceased.isActive && (
            <span className="ml-2 align-middle rounded bg-red-100 px-2 py-0.5 text-sm font-normal text-red-700">
              無効
            </span>
          )}
        </h1>
        <div className="flex gap-2">
          <Link
            href={`/parishioner/${parishionerId}/deceased/${deceasedId}/edit`}
            className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
          >
            編集
          </Link>
          {deceased.isActive ? (
            <button
              onClick={handleToggleActive}
              className="rounded border border-orange-300 bg-white px-4 py-2 text-sm text-orange-600 hover:bg-orange-50"
            >
              無効化
            </button>
          ) : (
            <button
              onClick={handleToggleActive}
              className="rounded border border-green-300 bg-white px-4 py-2 text-sm text-green-600 hover:bg-green-50"
            >
              有効化
            </button>
          )}
          <button
            onClick={handleDelete}
            className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            削除
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
        <div className="space-y-8">
        {/* 基本情報 */}
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">基本情報</h2>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-gray-500">俗名</dt>
              <dd>{deceased.secularName}（{deceased.secularNameKana}）</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">法名</dt>
              <dd>{deceased.buddhistName}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">門徒との続柄</dt>
              <dd>{deceased.relationship?.trim() || 'なし'}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">命日</dt>
              <dd>{deathDateStr}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">性別</dt>
              <dd>{genderLabels[deceased.gender] || deceased.gender}</dd>
            </div>
            {birthDateStr && (
              <div>
                <dt className="font-medium text-gray-500">生年月日</dt>
                <dd>
                  {birthDateStr}
                  {age !== null && `（享年${age}歳）`}
                </dd>
              </div>
            )}
            <div>
              <dt className="font-medium text-gray-500">備考</dt>
              <dd className="whitespace-pre-wrap">{deceased.memo?.trim() || 'なし'}</dd>
            </div>
          </dl>
        </section>

        {/* 墓の情報 */}
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">墓の情報</h2>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-gray-500">霊園名</dt>
              <dd>{deceased.graveCemeteryName?.trim() || 'なし'}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">墓の住所</dt>
              <dd>
                {deceased.graveAddress ? (
                  <>
                    {deceased.gravePostalCode && <span>〒{deceased.gravePostalCode} </span>}
                    {deceased.graveAddress}
                  </>
                ) : (
                  'なし'
                )}
              </dd>
            </div>
            {mapUrl && (
              <div>
                <dt className="font-medium text-gray-500">地図</dt>
                <dd>
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded border px-3 py-1 text-xs text-green-600 hover:bg-green-50"
                  >
                    Googleマップで開く
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* 法要設定 */}
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">法要設定</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="mb-1 font-medium text-gray-500">七日法要</dt>
              <dd>
                {(() => {
                  const enabled = SEVEN_DAYS_TYPES.filter(
                    (t) => deceased[t.field as keyof DeceasedDetail] === true
                  );
                  return enabled.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {enabled.map((t) => (
                        <span
                          key={t.type}
                          className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700"
                        >
                          {t.label}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-gray-900">設定なし</span>
                  );
                })()}
              </dd>
            </div>
            <div>
              <dt className="mb-1 font-medium text-gray-500">百箇日</dt>
              <dd>
                {deceased.performHyakkaichi ? (
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                    百箇日
                  </span>
                ) : (
                  <span className="text-gray-900">設定なし</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="mb-1 font-medium text-gray-500">年回設定</dt>
              <dd>
                {enabledNenka.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {enabledNenka.map((t) => (
                      <span
                        key={t.value}
                        className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700"
                      >
                        {t.label}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-gray-900">設定なし</span>
                )}
              </dd>
            </div>
          </dl>
        </section>
        </div>
      </div>

    </>
  );
}
