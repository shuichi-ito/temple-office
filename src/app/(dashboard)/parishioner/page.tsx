'use client';

import { useState, useEffect, Fragment } from 'react';
import Link from 'next/link';
import { toHiragana, isKatakana } from 'wanakana';

type Parishioner = {
  id: string;
  familyName: string;
  familyNameKana: string;
  givenName: string | null;
  givenNameKana: string | null;
  address: string;
  phoneNumber: string | null;
  monthlyMemorialDay: number | null;
  monthlyVisitEnabled: boolean;
  isShared: boolean;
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

// 門徒一覧画面（PRD 4.3.1, 5.2.4）
export default function ParishionerListPage() {
  const [parishioners, setParishioners] = useState<Parishioner[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchParishioners = async (searchQuery?: string) => {
    setLoading(true);
    setError('');
    try {
      const url = searchQuery
        ? `/api/parishioner?search=${encodeURIComponent(searchQuery)}`
        : '/api/parishioner';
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

  useEffect(() => {
    fetchParishioners();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // カタカナ入力をひらがなに変換して検索（PRD 4.3.1）
    let query = search;
    if (query && isKatakana(query)) {
      query = toHiragana(query);
    }
    fetchParishioners(query);
  };

  const grouped = groupByKana(parishioners);

  return (
    <>
      <Link href="/" className="text-sm text-blue-600 hover:underline">
        ← ダッシュボードに戻る
      </Link>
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

      <form onSubmit={handleSearch} className="mt-4 flex gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="名前で検索（ひらがな・カタカナ・漢字）"
          className="w-full rounded border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none md:w-64"
        />
        <button
          type="submit"
          className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-50"
        >
          検索
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-gray-500">読み込み中...</p>
      ) : error ? null : parishioners.length === 0 ? (
        <p className="mt-6 text-gray-500">門徒が登録されていません</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 font-medium">姓名</th>
                <th className="px-4 py-2 font-medium">住所</th>
                <th className="px-4 py-2 font-medium">電話番号</th>
                <th className="px-4 py-2 font-medium">月忌日</th>
                <th className="px-4 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {grouped.map(({ group, items }) => (
                <Fragment key={group}>
                  {/* 五十音グループ見出し行 */}
                  <tr className="bg-gray-50">
                    <td
                      colSpan={5}
                      className="border-b border-t px-4 py-1 text-xs font-semibold text-gray-700"
                    >
                      【{group}】
                    </td>
                  </tr>
                  {items.map((p) => (
                    <tr key={p.id} className="border-b hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <Link href={`/parishioner/${p.id}`} className="text-blue-600 hover:underline">
                          <div>
                            {p.familyName}
                            {p.givenName ? ` ${p.givenName}` : ''}
                            {p.isShared && (
                              <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-700">
                                共有
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-400">
                            {p.familyNameKana}
                            {p.givenNameKana ? ` ${p.givenNameKana}` : ''}
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{p.address}</td>
                      <td className="px-4 py-3 text-gray-600">{p.phoneNumber || '—'}</td>
                      <td className="px-4 py-3">
                        {p.monthlyMemorialDay
                          ? `毎月${p.monthlyMemorialDay}日${p.monthlyVisitEnabled ? '' : '（無効）'}`
                          : 'なし'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          {p.address && (
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded border px-3 py-1 text-xs text-green-600 hover:bg-green-50"
                            >
                              地図
                            </a>
                          )}
                          <Link
                            href={`/parishioner/${p.id}`}
                            className="rounded border px-3 py-1 text-xs hover:bg-gray-100"
                          >
                            詳細
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
