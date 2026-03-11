'use client';

import { useState, useEffect, Fragment, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { getAddressMapUrl } from '@/lib/google-maps';

type Parishioner = {
  id: string;
  familyName: string;
  familyNameKana: string;
  givenName: string | null;
  givenNameKana: string | null;
  address: string;
  monthlyMemorialDay: number | null;
  monthlyVisitEnabled: boolean;
  isShared: boolean;
  isActive: boolean;
};

// 五十音行の分類マップ
const kanaGroupMap: Record<string, string> = {
  あ: 'あ行', い: 'あ行', う: 'あ行', え: 'あ行', お: 'あ行',
  か: 'か行', き: 'か行', く: 'か行', け: 'か行', こ: 'か行',
  が: 'か行', ぎ: 'か行', ぐ: 'か行', げ: 'か行', ご: 'か行',
  さ: 'さ行', し: 'さ行', す: 'さ行', せ: 'さ行', そ: 'さ行',
  ざ: 'さ行', じ: 'さ行', ず: 'さ行', ぜ: 'さ行', ぞ: 'さ行',
  た: 'た行', ち: 'た行', つ: 'た行', て: 'た行', と: 'た行',
  だ: 'た行', ぢ: 'た行', づ: 'た行', で: 'た行', ど: 'た行',
  な: 'な行', に: 'な行', ぬ: 'な行', ね: 'な行', の: 'な行',
  は: 'は行', ひ: 'は行', ふ: 'は行', へ: 'は行', ほ: 'は行',
  ば: 'は行', び: 'は行', ぶ: 'は行', べ: 'は行', ぼ: 'は行',
  ぱ: 'は行', ぴ: 'は行', ぷ: 'は行', ぺ: 'は行', ぽ: 'は行',
  ま: 'ま行', み: 'ま行', む: 'ま行', め: 'ま行', も: 'ま行',
  や: 'や行', ゆ: 'や行', よ: 'や行',
  ら: 'ら行', り: 'ら行', る: 'ら行', れ: 'ら行', ろ: 'ら行',
  わ: 'わ行', を: 'わ行', ん: 'わ行',
};

const groupOrder = ['あ行', 'か行', 'さ行', 'た行', 'な行', 'は行', 'ま行', 'や行', 'ら行', 'わ行'];

function getKanaGroup(kana: string): string {
  const firstChar = kana.charAt(0);
  return kanaGroupMap[firstChar] || 'その他';
}

// 五十音グループに分類
function groupByKana(parishioners: Parishioner[]) {
  const groups: Record<string, Parishioner[]> = {};
  for (const p of parishioners) {
    const group = getKanaGroup(p.familyNameKana);
    if (!groups[group]) groups[group] = [];
    groups[group].push(p);
  }
  // グループ順にソート
  const orderedGroups: { group: string; items: Parishioner[] }[] = [];
  for (const g of groupOrder) {
    if (groups[g]) orderedGroups.push({ group: g, items: groups[g] });
  }
  if (groups['その他']) orderedGroups.push({ group: 'その他', items: groups['その他'] });
  return orderedGroups;
}

// 門徒行コンポーネント（グループ表示・フラット表示で共用）
function ParishionerRow({ p }: { p: Parishioner }) {
  return (
    <tr className="border-b hover:bg-blue-50">
      <td className="px-4 py-3">
        <Link href={`/parishioner/${p.id}`} className="inline text-blue-600 hover:underline">
          <span className="block">
            {p.familyName}
            {p.givenName ? ` ${p.givenName}` : ''}
            {!p.isActive && (
              <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">
                無効
              </span>
            )}
            {p.isShared && (
              <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-700">
                共有
              </span>
            )}
          </span>
          <span className="block text-xs text-gray-400">
            {p.familyNameKana}
            {p.givenNameKana ? ` ${p.givenNameKana}` : ''}
          </span>
        </Link>
      </td>
      <td className="px-4 py-3">
        {p.address ? (
          <a
            href={getAddressMapUrl(p.address)!}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline"
          >
            {p.address}
          </a>
        ) : (
          <span className="text-gray-400">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        {p.monthlyMemorialDay
          ? `${p.monthlyMemorialDay}日${p.monthlyVisitEnabled ? '' : '（無効）'}`
          : 'なし'}
      </td>
    </tr>
  );
}

// ソートアイコン（月忌日ヘッダー用）
function SortIcon({ sortOrder }: { sortOrder: 'asc' | 'desc' | null }) {
  return (
    <span className="ml-1 inline-flex flex-col text-[10px] leading-none">
      <span className={sortOrder === 'asc' ? 'text-blue-600' : 'text-gray-300'}>▲</span>
      <span className={sortOrder === 'desc' ? 'text-blue-600' : 'text-gray-300'}>▼</span>
    </span>
  );
}

// 門徒一覧の実装（useSearchParams を使うため Suspense で囲む必要がある）
function ParishionerListContent() {
  const searchParams = useSearchParams();

  const [parishioners, setParishioners] = useState<Parishioner[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterDay, setFilterDay] = useState<number | ''>(() => {
    const param = searchParams.get('filterDay');
    return param ? Number(param) : '';
  });
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(() => {
    const param = searchParams.get('sortOrder');
    return param === 'asc' || param === 'desc' ? param : null;
  });
  const [includeInactive, setIncludeInactive] = useState(() => searchParams.get('includeInactive') === 'true');

  const fetchParishioners = async (searchQuery?: string, inactive?: boolean) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (inactive) params.set('includeInactive', 'true');
      const qs = params.toString();
      const url = `/api/parishioner${qs ? '?' + qs : ''}`;
      const res = await fetch(url);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '取得に失敗しました');
      }
      const data = await res.json();
      setParishioners(data.parishioners);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  // 初期表示: URLにsearchパラメータがあればその値で検索
  const initialSearch = searchParams.get('search');
  useEffect(() => {
    fetchParishioners(initialSearch || undefined, includeInactive);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // フィルタ状態をURLに同期（ブラウザバック時の復元用）
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (filterDay !== '') params.set('filterDay', String(filterDay));
    if (sortOrder) params.set('sortOrder', sortOrder);
    if (includeInactive) params.set('includeInactive', 'true');
    const qs = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? '?' + qs : ''));
  }, [search, filterDay, sortOrder, includeInactive]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // カタカナ入力をひらがなに変換して検索（PRD 4.3.1）
    let query = search;
    if (query && isKatakana(query)) {
      query = toHiragana(query);
    }
    fetchParishioners(query, includeInactive);
  };

  // ソートトグル: null → asc → desc → null
  const toggleSort = () => {
    setSortOrder((prev) => {
      if (prev === null) return 'asc';
      if (prev === 'asc') return 'desc';
      return null;
    });
  };

  // フィルタ → ソート/グループのパイプライン
  const filtered = filterDay !== ''
    ? parishioners.filter((p) => p.monthlyMemorialDay === filterDay)
    : parishioners;

  const sorted = sortOrder
    ? [...filtered].sort((a, b) => {
        // null（月忌日なし）は常に末尾
        if (a.monthlyMemorialDay === null) return 1;
        if (b.monthlyMemorialDay === null) return -1;
        return sortOrder === 'asc'
          ? a.monthlyMemorialDay - b.monthlyMemorialDay
          : b.monthlyMemorialDay - a.monthlyMemorialDay;
      })
    : null;

  const grouped = sortOrder ? null : groupByKana(filtered);

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/parishioner')} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">門徒一覧</h1>
        {!error && (
          <Link
            href="/parishioner/new"
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
          >
            新規登録
          </Link>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">
        <div className="border-b px-4 py-3 space-y-3">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative w-full md:w-64">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="名前で検索（かな入力可）"
                className="w-full rounded border px-3 py-2 pr-8 text-sm focus:border-blue-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); fetchParishioners(undefined, includeInactive); }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 px-2 py-1 text-gray-400 hover:text-gray-600"
                  aria-label="検索クリア"
                >
                  ✕
                </button>
              )}
            </div>
            <button
              type="submit"
              className="whitespace-nowrap rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
            >
              検索
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">月忌日:</label>
              <div className="relative">
                <select
                  value={filterDay}
                  onChange={(e) => setFilterDay(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-28 rounded border px-3 py-1.5 pr-10 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">すべて</option>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>{d}日</option>
                  ))}
                </select>
                {filterDay !== '' && (
                  <button
                    type="button"
                    onClick={() => setFilterDay('')}
                    className="absolute right-4 top-1/2 -translate-y-1/2 px-2 py-1 text-gray-400 hover:text-gray-600"
                    aria-label="フィルタクリア"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
            <label className="flex items-center gap-1.5 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => {
                  setIncludeInactive(e.target.checked);
                  fetchParishioners(search || undefined, e.target.checked);
                }}
                className="rounded border-gray-300"
              />
              無効を含む
            </label>
          </div>
        </div>

        {error && (
          <div className="p-4">
            <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-4">
            <p className="text-gray-500">読み込み中...</p>
          </div>
        ) : error ? null : parishioners.length === 0 ? (
          <div className="p-4">
            <p className="text-gray-500">門徒が登録されていません</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <p className="text-gray-500">該当する門徒が見つかりません</p>
          </div>
        ) : (
          <div>
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-100">
                <tr>
                  <th className="px-4 py-3 font-medium">姓名</th>
                  <th className="px-4 py-3 font-medium">住所</th>
                  <th
                    className="cursor-pointer select-none px-4 py-3 font-medium hover:bg-gray-200"
                    onClick={toggleSort}
                  >
                    <span className="inline-flex items-center">
                      月忌日
                      <SortIcon sortOrder={sortOrder} />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted
                  ? sorted.map((p) => (
                      <ParishionerRow key={p.id} p={p} />
                    ))
                  : grouped!.map(({ group, items }) => (
                      <Fragment key={group}>
                        <tr className="bg-gray-100">
                          <td
                            colSpan={3}
                            className="border-b border-t px-4 py-1 text-xs font-semibold text-gray-700"
                          >
                            【{group}】
                          </td>
                        </tr>
                        {items.map((p) => (
                          <ParishionerRow key={p.id} p={p} />
                        ))}
                      </Fragment>
                    ))
                }
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

// 門徒一覧画面（PRD 4.3.1, 5.2.4）
// useSearchParams を使うため Suspense でラップ（CLAUDE.md: Vercelビルド時の注意）
export default function ParishionerListPage() {
  return (
    <Suspense fallback={<p className="mt-6 text-gray-500">読み込み中...</p>}>
      <ParishionerListContent />
    </Suspense>
  );
}
