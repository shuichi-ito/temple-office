/**
 * パンくずリストのルートラベル一元管理
 * 文言を変更する場合は、このファイルの ROUTE_LABELS のみ修正すれば全ページに反映される
 */

type BreadcrumbItem = { label: string; href: string };

/** ルートパターン → 表示ラベル の対応表 */
const ROUTE_LABELS: Record<string, string> = {
  '/': 'ダッシュボード',
  '/parishioner': '門徒一覧',
  '/parishioner/new': '新規登録',
  '/parishioner/[id]': '門徒詳細',
  '/parishioner/[id]/edit': '編集',
  '/parishioner/[id]/deceased/new': '故人登録',
  '/parishioner/[id]/deceased/[deceasedId]': '故人詳細',
  '/parishioner/[id]/deceased/[deceasedId]/edit': '編集',
  '/schedule': 'スケジュール一覧',
  '/schedule/[id]': 'スケジュール詳細',
  '/schedule/print': 'ハガキ印刷',
  '/schedule/print/preview': '印刷プレビュー',
  '/offering': 'お布施記録一覧',
  '/offering/new': '新規登録',
  '/offering/[id]': 'お布施記録詳細',
  '/offering/[id]/edit': '編集',
  '/offering/stats': '統計',
  '/fiscal-year': '年度締め',
  '/settings': '設定',
  '/settings/temple': '寺院一覧',
  '/settings/temple/new': '新規登録',
  '/settings/temple/[id]': '寺院詳細',
  '/settings/temple/[id]/edit': '編集',
  '/settings/offering-type': 'お布施種別管理',
  '/settings/backup': 'バックアップ',
  '/settings/restore': 'データ復元',
  '/settings/password': 'パスワード変更',
  '/user': 'ユーザー一覧',
  '/user/new': '新規登録',
  '/user/[id]': 'ユーザー詳細',
  '/user/[id]/edit': '編集',
};

/** ルートパターン内の [param] を実際の値に置換する */
function replaceParams(pattern: string, params: Record<string, string>): string {
  return pattern.replace(/\[(\w+)\]/g, (_, key) => params[key] ?? '');
}

/**
 * ルートパターンからパンくずの階層チェーンを構築する
 * URLパスを先頭から辿り、ROUTE_LABELS に定義されているパスのみ含める
 */
function getRouteChain(routePattern: string): string[] {
  const chain: string[] = ['/'];

  // /user はURL上 /settings の子ではないが、パンくず上は設定の下に表示する
  if (routePattern.startsWith('/user')) {
    chain.push('/settings');
  }

  const segments = routePattern.split('/').filter(Boolean);
  let current = '';
  for (const segment of segments) {
    current += '/' + segment;
    if (ROUTE_LABELS[current]) {
      chain.push(current);
    }
  }

  return chain;
}

/**
 * ルートパターンとパラメータからパンくずリストの items を生成する
 *
 * @param routePattern - Next.js のルートパターン（例: '/parishioner/[id]/edit'）
 * @param params - 動的セグメントの値（例: { id: 'abc123' }）
 *
 * @example
 * buildBreadcrumbs('/parishioner/[id]/edit', { id: 'abc123' })
 * // → [
 * //   { label: 'ダッシュボード', href: '/' },
 * //   { label: '門徒一覧', href: '/parishioner' },
 * //   { label: '門徒詳細', href: '/parishioner/abc123' },
 * //   { label: '編集', href: '/parishioner/abc123/edit' },
 * // ]
 */
export function buildBreadcrumbs(
  routePattern: string,
  params: Record<string, string> = {}
): BreadcrumbItem[] {
  const chain = getRouteChain(routePattern);
  return chain.map((pattern) => ({
    label: ROUTE_LABELS[pattern],
    href: replaceParams(pattern, params),
  }));
}
