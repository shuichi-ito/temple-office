---
paths:
  - "src/app/(dashboard)/**/*.tsx"
  - "src/components/**/*.tsx"
---

# UIコンポーネント・スタイルパターン

## フィードバック UI の規約

- **エラー通知**: フォーム送信のエラー（API 失敗・バリデーション）は `showToast(message, 'error')` で表示する。インラインの `serverError` state + JSX は使わない
- **確認ダイアログ**: ユーザーに判断を求めるダイアログ（月忌日変更、月参りOFF確認など）は `fixed inset-0 z-50` のモーダルオーバーレイで実装する。インライン（フォーム内埋め込み）は使わない（スクロール位置に依存して見落とされるため）

## 権限チェック画面のUIパターン

- APIが403を返す画面では、エラーメッセージ（「権限がありません」等）のみ表示する
- エラー時はアクションボタン（新規登録・編集・削除等）を非表示にする
- エラー時に「データが登録されていません」等の空データメッセージを表示しない

## ダッシュボード画面のカード・配色規約

- ページ背景は `bg-gray-50`（`src/app/layout.tsx` の `<body>` で設定）
- **テーブル・フォーム・詳細コンテンツは白カード内に配置する**（背景から浮き上がらせる）
- 一覧ページのカード: `<div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">`
  - `overflow-hidden` 必須（テーブル最終行の `border-b` がカード角丸を突き破るのを防止）
  - 検索・フィルタエリア: カード内上部に `<div className="p-4">` で配置。複数のフィルタセクションを並べる場合、セクション間に `border-b` は不要（最後のセクションのみ `border-b` を付ける）
  - テーブル: `<div className="overflow-x-auto">` でカード内に配置（モバイルスクロール対応）
- 詳細ページのカード: `<div className="mt-4 rounded-lg bg-white p-6 shadow-sm">`
- フォームページのカード: `<div className="mt-4 max-w-lg rounded-lg bg-white p-6 shadow-sm">`
- テーブルの `<thead>` は `bg-gray-100` を使用（`bg-gray-50` は白カード上で視認性が低いため不可）
- テーブル行のホバーは `hover:bg-blue-50`（thead の `bg-gray-100` と区別するため薄い青色を使用）
- 灰色背景（`bg-gray-50`）上のセカンダリボタン: `bg-white hover:bg-gray-100`
- 灰色背景上の削除ボタン: `bg-white border-red-300 text-red-600 hover:bg-red-50`
- 白カード内のセカンダリボタン: `hover:bg-gray-100`
- **`hover:bg-gray-50` は使用禁止**（ページ背景と同色のため視認不可）
- カード内のエラーアラートは `mx-4 my-4` で上下左右にマージンを確保する（カード端に接触させない）
- カードの二重ネストを避ける（既に `bg-white` コンテナがある場合は追加しない）

## 共通UIコンポーネント（src/components/ui/）

新規・編集ページでは以下の共通コンポーネントを使う。既存ページは編集時に段階的に移行する。

- **Button**: `<Button variant="primary|secondary|danger|orange|green" size="sm|md" icon={...}>` — ボタン要素用。デフォルト: `variant="primary" size="md"`。`icon` prop に lucide-react アイコンを渡す（例: `<Button icon={<Plus className="h-4 w-4" />}>新規登録</Button>`）
- **LinkButton**: `<LinkButton href="..." variant="primary|secondary" size="sm|md" icon={...}>` — Next.js Link をボタンスタイルで描画。Button.tsx からnamed export
- **Badge**: `<Badge color="green|red|orange|blue|yellow|gray">` — ステータスバッジ用
- **Card**: `<Card variant="list|detail|form">` — ページコンテンツのカードラッパー用。デフォルト: `variant="list"`
- **FormField**: `<FormField label="ラベル" required error={errors.field?.message}>` — フォームフィールドのラベル+エラー表示用
- **inputStyles**: `className={inputStyles}` — input/select/textarea の共通クラス文字列定数。FormField.tsx からexport
- **Modal**: `<Modal open={showModal} onClose={...} maxWidth="sm|md">` — モーダルオーバーレイ+コンテンツ用。デフォルト: `maxWidth="sm"`
- **Alert**: `<Alert variant="error|info">` — エラー・情報アラート用。デフォルト: `variant="error"`
- import は `@/components/ui/Button` のように個別ファイルから行う（barrel export なし）
- 各コンポーネントは `className` prop でスタイルを追加できる（`w-full`, `flex-1`, `mt-4` 等）
- ロールバッジには `ROLE_BADGE_COLORS`（`@/lib/role`）と `<Badge>` を組み合わせて使う: `<Badge color={ROLE_BADGE_COLORS[role]}>`
- 概念実証の移行例: `src/app/(dashboard)/parishioner/[id]/page.tsx`

## アイコンとアニメーションの規約

- アイコンには `lucide-react` を使用する。インラインSVGは使わない
- アニメーション keyframes は `src/app/globals.css` に一元定義する（各コンポーネントに散らさない）

## 詳細画面の共通UIパターン

- 備考（memo）は基本情報セクションの `<dl>` グリッド内にインライン表示する（独立した `<section>` にしない）
- 備考は常に表示する（条件付きレンダリング `{xxx.memo && ...}` にしない）
- 備考が空・null・スペースのみの場合は「なし」と表示する（`{xxx.memo?.trim() || 'なし'}`）

## パンくずリストの実装ルール

- パンくずリストのラベルは `src/lib/breadcrumb-config.ts` の `ROUTE_LABELS` で一元管理する。各ページにラベルをベタ書きしない
- **新しい画面を追加する場合**: `ROUTE_LABELS` にルートパターン（例: `'/example/[id]': '例詳細'`）を追加し、ページ側では `buildBreadcrumbs(routePattern, params)` を使用する
- **ラベルを変更する場合**: `breadcrumb-config.ts` の `ROUTE_LABELS` の該当1行のみ修正する（全ページに自動反映）
- URL階層とパンくず階層が異なるルート（例: `/user` は URL上ルート直下だがパンくず上は「設定」の子）は、`getRouteChain()` 内の特殊ケースとして処理する

## 新規ファイル作成時のお手本

- 新しい feature ディレクトリ: `src/features/parishioner/` を参考にする
- 新しい API route: `src/app/api/parishioner/[id]/route.ts` を参考にする
- 新しい一覧画面: `src/app/(dashboard)/parishioner/page.tsx` を参考にする
- 新しい詳細画面: `src/app/(dashboard)/parishioner/[id]/page.tsx` を参考にする
- 新しい編集画面: `src/app/(dashboard)/parishioner/[id]/edit/page.tsx` を参考にする
