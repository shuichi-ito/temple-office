# 実装ルール

## プロジェクト概要
- **用途**: 小規模寺院向け門徒・スケジュール・お布施管理アプリ（1〜5ユーザー）
- **技術スタック**: Next.js 16 (App Router) / TypeScript / Tailwind CSS 4 / PostgreSQL (Supabase) / Prisma 6 / Zod 4 / Auth.js v5
- **デプロイ**: Vercel Free Plan（サーバーレス関数 10秒タイムアウト制限あり）
- **仕様書**: PRD.md（実装の唯一の情報源）

---

## **最重要ルール: git commit / git push の実行制限**

> **git commit は、ユーザーが「コミットして」と明示的に指示した場合にのみ実行する。それ以外のいかなる状況でも実行してはならない。**
> **git push は、ユーザーが「プッシュして」と明示的に指示した場合にのみ実行する。それ以外のいかなる状況でも実行してはならない。**
> **commit と push は別の操作である。「コミットして」→ commit のみ。「プッシュして」→ push のみ。「コミット＆プッシュして」→ 両方。**

### 判断基準
- **「現在のメッセージ」** で明示的に指示されている場合のみ実行する（前タスクの指示は引き継がない）
- 「はい、変更してください」等のコード変更の承認は commit の指示 **ではない**
- 自己判断での自動 commit・自動 push は禁止（「ついでにコミット」「問題ないのでコミット」等）

### 返答テンプレート
- **変更完了時**: 変更内容 → 検証結果 → 「コミットが必要な場合はお知らせください。」
- **コミット完了時**（push 指示なし）: コミット結果 → 「プッシュしましょうか？」

---

## AI実装時のルール（Cursor / Claude Code）

### アーキテクチャの遵守
- PRD 2.4 のディレクトリ構成とレイヤ責務を守る。Controller は HTTP のみ、Service にビジネスロジック、Repository に Prisma のみ。
- `features/*` の public API は各 `index.ts` からだけ export する。他から `*.service.ts` などを直接 import しない。
- 論理削除・権限チェック・年度締め制限など、PRD 3.4 のデータ整合性ルールを API で必ず満たす。

### Prisma クエリの注意点
- `prisma.ts` の `$extends` で論理削除フィルタを実装しているが、`findUnique` + `include` の組み合わせでフィルタが正しく動作しないケースがある
- ID で1件取得する場合は `findFirst({ where: { id } })` を使う（`findFirst` は `$extends` の `where` 自動付与が確実に動作する）
- `$extends` の論理削除フィルタは `findMany`, `findFirst`, `findUnique`, `count`, `groupBy`, `aggregate` に対応済み。新しい Prisma クエリメソッド（`$queryRaw` 等）を使う場合は `deletedAt` フィルタを手動で追加すること

### トランザクションの規約（AsyncLocalStorage パターン）
- **repository 関数では `prisma` を直接使わず `getClient()` を使う**: `import { getClient } from '@/lib/prisma'` でインポートし、`getClient().model.operation()` で呼び出す。これにより `withTransaction()` 内から呼ばれた場合に自動的にトランザクションに参加する
- **複数テーブルへの書き込みを伴う service 関数は `withTransaction()` で囲む**: `import { withTransaction } from '@/lib/prisma'` でインポートし、`return withTransaction(async () => { ... })` で囲む
- **`import prisma from '@/lib/prisma'` は使用禁止**: 既存コードはすべて `getClient()` に移行済み。新規コードでも `prisma` を直接インポートしない
- **ネスト安全**: `withTransaction()` 内でさらに `withTransaction()` を呼んでも、内側は外側のトランザクションを再利用する（二重トランザクションにならない）
- **読み取り専用の操作にはトランザクション不要**: 一覧取得・詳細取得など読み取りのみの関数は `withTransaction()` で囲まなくてよい。`getClient()` はトランザクション外では通常の prisma クライアントを返す

### Prisma 更新時の undefined / null の使い分け
- Prisma の `update()` に渡すオブジェクトで、`undefined` は **「このフィールドを更新しない」** と解釈される（フィールドがスキップされる）
- `null` は **「このフィールドを NULL に更新する」** と解釈される
- optional フィールド（memo 等）をクリアしたい場合は、`undefined` ではなく **`null` を明示的に渡す**こと
- フロントエンドで `value || undefined` としてしまうと空文字が `undefined` に変換されてクリアできないバグになる。クリアさせたい場合は `value || null` を使う
- サービス層で「変更なし / クリア / 値セット」の3パターンを扱う場合は、`undefined` → 変更なし、`null` → クリア、`string` → 値セット のパターンを採用する

### 日付フォーマットの規約（タイムゾーン）
- 日付・日時の表示には `src/lib/date-utils.ts` のユーティリティを使う。`toLocaleDateString('ja-JP')` / `toLocaleString('ja-JP')` を直接使わない（Vercel等UTC環境で9時間ずれるため）
- `formatDate(date)`: 日付のみ（例: "2025/3/15"）
- `formatDateTime(date)`: 日時（例: "2025/3/15 10:30:45"）
- `formatDateWithOptions(date, options)`: オプション付き（年月表示等）
- すべて `timeZone: 'Asia/Tokyo'` が自動付与される
- **API側で「今日」「今月」等の日付境界を計算する場合**も `date-utils.ts` のユーティリティを使う。`new Date(now.getFullYear(), now.getMonth(), now.getDate())` はサーバーのシステムTZに依存し、Vercel（UTC）で9時間ずれるため使用禁止
- `getJSTTodayStart(now?)`: JST基準の「今日 00:00:00」（UTC の Date として返す）
- `getJSTMonthStart(now?)`: JST基準の「今月1日 00:00:00」
- `getJSTMonthEnd(now?)`: JST基準の「今月末日 23:59:59」

### 無効化と論理削除の区別
- `isActive = false`（無効化）と `deletedAt` セット（論理削除）は別概念。混同しない
- **無効化**: `isActive = false` のみ更新。`deletedAt` はセットしない。一覧に表示され続け、再有効化が可能
- **論理削除**: `deletedAt` をセット。`$extends` により一覧から消える。復元不可
- 「無効化ボタン」の実装で `softDelete` 系関数を呼ばないこと
- 現在 `isActive` を持つモデル: `Deceased`, `OfferingType`, `Parishioner`, `User`

### Prisma クライアントの自動再生成（Git フック）
- `git pull` / `git merge` で `prisma/schema.prisma` が変更された場合、`post-merge` フックが自動で `prisma generate` を実行する
- フックは `.githooks/post-merge` に定義。`npm install` 時に `prepare` スクリプトで `git config core.hooksPath .githooks` が設定される
- **新しい開発環境をセットアップした場合**: `npm install` を実行すればフックパスが自動設定される
- **`schema.prisma` を変更するPRをマージした後**: フックが自動実行されるため、手動の `prisma generate` は不要

### Vercelビルド時の注意
- `useSearchParams()` を使うコンポーネントは必ず `<Suspense>` で囲む（ビルド時に Suspense 境界を要求するエラーが出る）
- サードパーティSDK（Resend 等）をモジュールトップレベルで `new` しない。ビルド時に環境変数が未定義でクラッシュするため、遅延初期化パターン（関数内で初回呼び出し時に生成）を使う
- `postinstall` スクリプトに `prisma generate` が必須（Vercel の npm install 直後に Prisma クライアントを生成するため）

### Zodバリデーションの規約
- 文字列フィールドには `.trim()` を付与する（スペースのみの入力を防止し、前後の空白を除去してからDBに保存する）
- パスワードフィールドは `.trim()` の対象外とする（スペースを含むパスワードを許容）
- `z.number()` で NaN/null を許容する場合は `z.union()` を使う（`z.preprocess()` は output 型が unknown になり react-hook-form の Resolver と不整合を起こすため非推奨）:
  ```ts
  z.union([
    z.number().int().min(1).max(31),  // 正常値
    z.nan().transform(() => null),     // NaN → null
    z.null(),                          // null 許容
  ]).optional()
  ```

### route.ts の実装パターン（api-utils ヘルパー）
- 新規 route.ts を作成する際は `src/lib/api-utils.ts` のヘルパー関数を使う。認証・バリデーション・エラー処理を直書きしない
- **`requireAuth(permissionFn?)`**: セッション取得 + アカウント有効性チェック + 権限チェック。未認証→401、アカウント無効→401（「アカウントが無効化されています」）、権限なし→403。毎リクエストDBから `isActive` を確認するため、ログイン済みユーザーが無効化された場合も即座に拒否される
- **`validateBody(body, schema)`**: Zod バリデーション。失敗→400（issues 配列）
- **`handleError(error, mapping?, defaultStatus?)`**: catch ブロック用。キーワード→ステータスのマッピング
- 実装パターンは `src/app/api/parishioner/[id]/route.ts` を参照
- 認証不要のエンドポイント（setup, password-reset）では `requireAuth` を省略し、`validateBody` と `handleError` のみ使用する
- `import { auth } from '@/lib/auth'` を route.ts で直接使わない（`requireAuth` 経由で使う）

### 楽観的ロック（Optimistic Locking）の実装パターン
- 全 PATCH エンドポイントに `updatedAt` ベースの競合検出を適用する（PRD 3.4.9）
- **サービス層**: edit 関数に `clientUpdatedAt?: string` 引数を追加し、既存レコード取得後に `assertNotStale(existing.updatedAt, clientUpdatedAt)` を呼ぶ（`src/lib/optimistic-lock.ts`）
- **APIルート層**: リクエストボディから `updatedAt` を **Zod バリデーション前に** 分離（`const { updatedAt: clientUpdatedAt, ...data } = body`）し、サービスに渡す。`handleError` に `['他のユーザー', 409]` マッピングを追加
- **フロントエンド**: GET レスポンスの `updatedAt` を `useRef` で保持し、PATCH リクエストのボディに `updatedAt` として含める
- `clientUpdatedAt` が未送信の場合はチェックをスキップする（後方互換性を維持）
- 新しい編集エンドポイントを追加する場合もこのパターンに従うこと

### 権限チェックの一元管理（src/lib/role.ts）
- 権限チェック関数（`canViewParishioner` 等）は `src/lib/role.ts` に一元定義する。各 service ファイルに個別定義しない
- `PERMISSION_MAP` がどのロールがどの権限を持つかの **唯一の定義**。新しい権限を追加する場合はここに1行追加する
- 新しいロールを追加する場合は `ROLES` 配列・`ROLE_LABELS`・`ROLE_BADGE_STYLES` に追加し、`PERMISSION_MAP` の各権限に必要に応じてロールを追加する
- route.ts からの権限関数 import は `@/lib/role` から行う（`@/features/*/service` からではない）
- UI でのロール表示ラベル・バッジスタイルも `@/lib/role` の `ROLE_LABELS` / `ROLE_BADGE_STYLES` を使う（ローカル定義しない）
- `user.service.ts` の `user.role === 'manager'`（最後の管理者削除防止）はドメインロジックであり、権限チェックではないため `role.ts` の対象外

### カスタム権限（UserPermission）の動作ルール
- `requireAuth` は **ロールベースチェック → カスタム権限チェック** の2段階で権限を判定する
- **管理者**: 全権限 `true`。カスタム権限（UserPermission テーブル）は完全に無視される。カスタム権限で `false` にしても効果なし
- **閲覧者**: 閲覧権限（`view:*`）のみ。カスタム権限は完全に無効。カスタム権限レコードがあっても無視される
- **スタッフ**: カスタム権限が優先される。カスタム権限で `false` に設定すれば、ロールのデフォルトが `true` でも権限を制限できる（例: スタッフから門徒削除権限を外す）
- **ロール変更時にカスタム権限はリセットしない**: スタッフ→閲覧者→スタッフのようにロールを一時変更して戻した場合、元のカスタム権限設定がそのまま残る。管理者が再設定する手間を省くための仕様
- **デフォルト権限の定義場所**: `getDefaultPermissions()` は `src/lib/role.ts` に定義。新しい権限を追加する場合は `PERMISSION_MAP` と `getDefaultPermissions` の両方を更新する

### フィードバックUI の規約
- **エラー通知**: フォーム送信のエラー（API 失敗・バリデーション）は `showToast(message, 'error')` で表示する。インラインの `serverError` state + JSX は使わない
- **確認ダイアログ**: ユーザーに判断を求めるダイアログ（月忌日変更、月参りOFF確認など）は `fixed inset-0 z-50` のモーダルオーバーレイで実装する。インライン（フォーム内埋め込み）は使わない（スクロール位置に依存して見落とされるため）

### 権限チェック画面のUIパターン
- APIが403を返す画面では、エラーメッセージ（「権限がありません」等）のみ表示する
- エラー時はアクションボタン（新規登録・編集・削除等）を非表示にする
- エラー時に「データが登録されていません」等の空データメッセージを表示しない

### ダッシュボード画面のカード・配色規約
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
- 設定ページ（`settings/page.tsx`）とバックアップページは既にカードパターン実装済み — 変更不要

### 共通UIコンポーネント（src/components/ui/）
- **新規・編集ページでは以下の共通コンポーネントを使う**。既存ページは編集時に段階的に移行する
- **Button**: `<Button variant="primary|secondary|danger|orange|green" size="sm|md" icon={...}>` — ボタン要素用。デフォルト: `variant="primary" size="md"`。`icon` prop に lucide-react アイコンを渡す（例: `<Button icon={<Plus className="h-4 w-4" />}>新規登録</Button>`）
- **LinkButton**: `<LinkButton href="..." variant="primary|secondary" size="sm|md" icon={...}>` — Next.js Link をボタンスタイルで描画。Button.tsx からnamed export。`icon` prop は Button と同様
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

### アイコンとアニメーションの規約
- アイコンには `lucide-react` を使用する。インラインSVGは使わない
- アニメーション keyframes は `src/app/globals.css` に一元定義する（各コンポーネントに散らさない）

### 詳細画面の共通UIパターン
- 備考（memo）は基本情報セクションの `<dl>` グリッド内にインライン表示する（独立した `<section>` にしない）
- 備考は常に表示する（条件付きレンダリング `{xxx.memo && ...}` にしない）
- 備考が空・null・スペースのみの場合は「なし」と表示する（`{xxx.memo?.trim() || 'なし'}`）

### 月参りスケジュールの仮想化パターン
- 月参り（`scheduleType = 'monthly'`）は `ScheduleTemplate` のルール（`repeatDay`, `effectiveFrom`, `effectiveUntil`）から動的計算する。将来の月参りはDBに保存しない
- DBに保存するのは **完了済み**（`isCompleted = true`）と **例外**（`exceptionType = 'RESCHEDULED'` or `'CANCELLED'`）のみ
- 年回・七日法要・百箇日は従来通りDB保存（仮想化の対象外）
- **仮想スケジュールID**: `virtual-{templateId}-{yyyy}-{mm}` 形式。`isVirtualId(id)` で判定
- **仮想スケジュールの編集**: `createMonthlyException({ exceptionType: 'RESCHEDULED' })` で例外レコードを作成
- **仮想スケジュールのキャンセル**: `createMonthlyException({ exceptionType: 'CANCELLED' })` で例外レコードを作成
- **仮想スケジュールの完了**: `materializeVirtualSchedule()` でまず実レコード化してから、通常の完了ロジックを実行
- **フロントエンド**: 仮想IDの場合は楽観的ロック（`updatedAt`）をスキップ。編集/キャンセル/完了後にレスポンスのIDが変わった場合は `router.replace` でリダイレクト
- **`getSchedules` の4クエリパターン**: (1)月参り以外をDB検索 (2)月参りテンプレート取得 (3)故人の命日情報取得（上限・除外月算出用） (4)月参り実レコード取得 → 仮想計算＋マージ＋結合ソート。N+1問題を回避
- **月参り生成上限（50回忌 = 弔い上げ）**: 門徒に紐づく故人のうち最も未来の命日 + 49年の同月末が上限。故人ゼロ件の門徒は仮想スケジュールを生成しない
- **祥月命日の月は除外**: 各故人の命日と同年同月には月参りを生成しない（年11回）。`computeVirtualMonthlySchedules` の `excludeYearMonths` パラメータで制御
- **テンプレート範囲検索**: `findMonthlyTemplatesForRange` は `effectiveFrom`/`effectiveUntil` と日付範囲の重なりで検索し、テンプレート自体の `isActive` でフィルタしない（`effectiveUntil` で制御するため）。ただし門徒の `isActive` でフィルタする（無効化された門徒の月参りは除外）
- **スケジュール一覧と門徒の無効化**: 無効化された門徒のスケジュールはデータを変更せずクエリ時にフィルタする（有効化で自動復帰）。完了済みスケジュールは実績として常に表示する
- **スケジュール一覧と故人の無効化**: 無効化された故人のスケジュールも同様にクエリ時にフィルタする（有効化で自動復帰）。完了済みスケジュールは実績として常に表示する。月参りは門徒に紐づくため故人の無効化の影響を受けない
- **門徒の `monthlyVisitEnabled` トグル**: OFF→ON でテンプレートがなければ新規作成、ON→OFF で既存テンプレートの `effectiveUntil` を設定
- **門徒削除時のスケジュールカウント**: 非月参りDBスケジュール数 + 有効な月参りテンプレート数の合計でチェック（仮想月参りはDBにないため）

### パンくずリストの実装ルール
- パンくずリストのラベルは `src/lib/breadcrumb-config.ts` の `ROUTE_LABELS` で一元管理する。各ページにラベルをベタ書きしない
- **新しい画面を追加する場合**: `ROUTE_LABELS` にルートパターン（例: `'/example/[id]': '例詳細'`）を追加し、ページ側では `buildBreadcrumbs(routePattern, params)` を使用する
- **ラベルを変更する場合**: `breadcrumb-config.ts` の `ROUTE_LABELS` の該当1行のみ修正する（全ページに自動反映）
- URL階層とパンくず階層が異なるルート（例: `/user` は URL上ルート直下だがパンくず上は「設定」の子）は、`getRouteChain()` 内の特殊ケースとして処理する

### 新規ファイル作成時のお手本
- 新しい feature ディレクトリ: `src/features/parishioner/` を参考にする
- 新しい API route: `src/app/api/parishioner/[id]/route.ts` を参考にする
- 新しい一覧画面: `src/app/(dashboard)/parishioner/page.tsx` を参考にする
- 新しい詳細画面: `src/app/(dashboard)/parishioner/[id]/page.tsx` を参考にする
- 新しい編集画面: `src/app/(dashboard)/parishioner/[id]/edit/page.tsx` を参考にする

### 仕様の参照
- **仕様の唯一の情報源はPRD.md**とする。実装前に該当するPRDの節（目次のリンク先）を確認し、そこに書かれている内容に厳密に従う。
- 曖昧な点やPRDにない振る舞いが出てきたら、推測で実装せず「PRDの〇〇に記載がありません。〇〇でよいか確認したい」と質問する。

### フェーズ順の遵守
- PRD 第7章のフェーズ順を守る。今のフェーズで触らない機能のコードは書かない。

### JSX/HTML構造変更時の検証（必須）
- JSXのタグ構造（`<div>` の追加・削除・統合・分割など）を変更した場合は、**編集後に変更を含むブロック全体をReadツールで読み直し、開始タグと閉じタグの対応が正しいことを確認してから完了とする**
- 部分的な置換だけで済ませず、親要素から閉じタグまでの構造を通しで確認する

### コード品質
- 日本語のユーザー向けメッセージ・ラベル・バリデーションエラーは日本語で書く。
- 複雑なロジック（年回計算、会計年度、月参り生成など）には日本語コメントを残す。
- `.env` のシークレット値、APIキー、パスワードをコードやコミットに含めない。

### 実装前の計画（プランモード）
- 以下に該当する場合は、コードを書く前にプランモードで設計を提示し、ユーザーの承認を得る:
  - 設計上の選択肢が複数あり、どちらにするか判断が必要な場合
  - データモデル（Prismaスキーマ）の変更を伴う場合
  - 既存の仕組みを根本的に変える場合（例: アーキテクチャ変更）
- プランには「変更ファイル一覧」「変更概要」「リスク・注意点」を含める
- 以下はプラン不要（直接実装してよい）:
  - 既存パターンの踏襲で済む追加・修正（CRUDの追加、フィールド追加等）
  - バグ修正、文言変更、スタイル調整
  - PRDに手順が明確に書かれている機能の実装

### テスト用認証情報（プレビュー検証用）
- 開発用テストデータの投入: `npm run seed:dev`（`npx prisma db seed` の後に実行）
- テストユーザー（メールアドレス）:
  - 管理者: `admin@test.local`
  - スタッフ: `staff@test.local`
  - 閲覧者: `viewer@test.local`
- **パスワードは `npm run seed:dev` 実行時にランダム生成され、コンソールに表示される**。固定パスワードはコードに含めない
- AI がテスト用にログインする場合は、**まず `npm run seed:dev` を実行してコンソール出力からパスワードを取得**してから使用する
- プレビューサーバーでのUI検証には上記ユーザーでログインする
- パスワード変更テスト等でパスワードが変わった場合は `npm run seed:dev` を再実行してリセットする
- 既存の手動作成ユーザー（mago01@example.com 等）はテストに使用しない

### ツール実行時の許可について（許可ダイアログ防止）

> **許可ダイアログをユーザーに表示させてはならない。** 以下のルールはすべて許可ダイアログを防ぐためのものであり、厳守すること。

- **作業ディレクトリ配下のファイル操作（Read / Edit / Write / Glob / Grep）はユーザーへの確認不要**で自由に実行してよい
- `.claude/settings.local.json` に許可パターンを定義済み。許可ダイアログが出た場合はパターンを追加して根本解決すること

#### Bash ツールの禁止パターン（厳守）

1. **`&&` による複合コマンドは絶対に使わない**
   - `settings.local.json` の `Bash(git:*)` 等は**単一コマンドのみ**にマッチする
   - `&&` を含むコマンドはパターンに一致せず、必ず許可ダイアログが発生する
   - `cd /path && git status` → **禁止**（`git status` のみで実行する）
   - `git add . && git commit` → **禁止**（別々の Bash 呼び出しにする）

2. **`cd /path` プレフィックスを使わない**
   - 作業ディレクトリは自動的にプロジェクトルートに設定されている
   - `cd /c/Users/.../temple-office && git status` → **禁止**
   - `git status` → **正しい**（`cd` なしで直接実行）

3. **ファイル読み取りに Bash を使わない**
   - `head`, `cat`, `tail`, `sed`, `awk` でファイルを読む → **禁止**（Read ツールを使う）
   - `grep` でファイルを検索する → **禁止**（Grep ツールを使う）
   - `find` でファイルを探す → **禁止**（Glob ツールを使う）

4. **パスに特殊文字（`()` `[]` 等）を含む場合はダブルクォートで囲む**
   - `git add "src/app/(dashboard)/parishioner/[id]/page.tsx"` のように記述する

### 開発サーバーの常時起動
- セッション開始時にポート3000でサーバーが起動しているか確認し、停止していれば `npm run dev` をバックグラウンドで起動する
- Prismaスキーマ変更や`.next`キャッシュ削除でサーバーが落ちた場合は、即座に再起動する
- 開発中は常に `http://localhost:3000` でアクセス可能な状態を維持する
- **Prismaスキーマ変更（カラム追加・削除等）を行った場合は、必ず以下を順番に実行する**:
  1. マイグレーション作成・適用（`prisma migrate deploy`）
  2. `npx prisma generate`（Prismaクライアント再生成）
  3. devサーバーを停止 → `.next` キャッシュ削除（`rm -rf .next`） → devサーバー再起動
  - `.next` キャッシュに古いPrismaクライアントが残ると「column does not exist」ランタイムエラーが発生する。`prisma generate` だけでは不十分で、キャッシュ削除+再起動が必須

### 検証コマンド
- **フル検証**（機能追加・ロジック変更・スキーマ変更時）:
  `npx tsc --noEmit` → `npm run lint` → `npm run test` → `npm run build`
- **軽量検証**（文言修正・スタイル変更・ドキュメントのみの変更時）:
  `npx tsc --noEmit` のみ
- どちらを実行するかはAIが変更内容から判断する。フォーマットエラーは `npm run format` で自動修正してよい

### テストコードの維持ルール
- `src/lib/` 配下のユーティリティ関数（純粋関数）を変更・追加した場合は、対応する `*.test.ts` も更新・追加する
- テストファイルが存在する service の関数を変更した場合は、対応するテストケースも更新・追加する
- `.skip` / `.only` をコミットに含めない（デバッグ用の一時的な使用のみ許可）
- テストが失敗した状態でコミットを提案しない

### 実装後のテスト（必須）
- **機能実装・機能変更を行った場合は、コミット提案前に以下の検証をすべて行う**:
  1. 検証コマンド（上記）を実行し、エラーゼロを確認
  2. プレビューサーバーでの動作確認:
     - テストユーザーでログインしてからテストする（認証情報の取得手順は「テスト用認証情報」セクション参照）
     - 変更した画面のUI表示（スクリーンショットで確認）
     - 変更したAPIの正常系レスポンス（`preview_eval` の `fetch` で確認）
     - 境界値テスト: 日付（月末日・うるう年・TZ境界・年またぎ）、数値（0, null, 最大値）など
  3. サーバーエラー・コンソールエラーがゼロであることを確認
- **UI テストツールの優先順位**:
  1. **第1優先: Claude Preview ツール（`preview_*`）** — Claude Code Desktop の組み込みブラウザ。ユーザーのPC に影響なし
  2. **第2優先: Playwright MCP（`mcp__playwright__*`）** — 別ブラウザプロセスを起動してテスト。ユーザーのPC上にウィンドウが表示される
  3. **どちらも利用不可の場合**: ユーザーにアラートを通知し、手動テストを依頼する。APIレベルの `curl` テストのみ自動実行する
  - **Chrome ブラウザ MCP ツール（`mcp__Claude_in_Chrome__*`）は使用禁止**（Chrome DevTools Protocol 接続により「Claude がこのブラウザのデバッグを開始しました」通知が繰り返し表示され、ユーザーの作業を妨害するため）
- **テスト中に生成した一時ファイル（スクリーンショット等）はテスト完了後に必ず削除する**（Git の変更履歴に残さない）
- テストで発見したバグは修正してからコミットする
- テスト結果のサマリーをコミット提案時に報告する

### スコープの厳守
- 依頼された機能に直接関係するファイルのみ変更する
- 変更対象のファイル内で見つけた軽微な問題（typo、未使用import等）はついでに修正してよい
- 変更対象外のファイルに問題を発見した場合は、修正せず報告する（「〇〇にも問題がありますが、今回のスコープ外です。別途対応しますか？」）
- 依頼に含まれないリファクタリングは行わない

### エラー時のリカバリと自律的問題解決
- **技術的な問題は自力で解決を試みる**: ビルドエラー、テスト失敗、型エラー、lint警告などの技術的問題は、ユーザーに質問せずまず自力で原因を特定・修正する。ユーザーのコンテキストスイッチを最小化する
- **仕様の疑問はユーザーに確認する**: PRDに記載がない振る舞い、ビジネスルールの解釈、UIの選択肢など仕様に関わる判断は、推測で実装せず質問する（「仕様の参照」セクションのルール通り）
- 同じアプローチで2回連続失敗した場合は、リトライせず原因を再分析する
- 原因が特定できない場合はユーザーに状況を報告し、判断を仰ぐ
- 「とりあえず動く」回避策より、根本原因の特定を優先する
- **実装途中で前提が崩れた場合は立ち止まって再計画する**: 想定外の依存関係の発見、設計上の問題への気づき、既存コードとの整合性の問題など、当初の計画では対処できない状況が発生した場合は、そのまま突き進まず一度立ち止まる。状況をユーザーに報告し、必要に応じてプランモードで再設計する

### 依存パッケージの追加
- 新しいnpmパッケージの追加はユーザーに確認してから実行する
- package.json に既にあるパッケージのみ使用する。存在しないライブラリを推測でimportしない

### コミットの分割判断
- コミット依頼を受けた際、変更内容に応じて**自動的に**1つにまとめるか複数に分けるかを判断する
- 分割の基準: 論理的に独立した変更（例: 機能追加 / バグ修正 / 設定変更）は別コミットにする
- 密接に関連する変更（例: 機能コード + その機能のPRD更新）は同じコミットにまとめる

### コミットメッセージの規約（Commitlint）
- **すべてのコミットメッセージは Commitlint 形式に従う**
- 形式: `<type>: <subject>`（日本語でOK）
- **必ず使用する type（接頭辞）**:
  - `feat:` 新機能追加（例: `feat: 門徒一覧にソート機能を追加`）
  - `fix:` バグ修正（例: `fix: 一覧画面の検索バグ修正`）
  - `docs:` ドキュメントのみの変更（例: `docs: READMEにセットアップ手順を追加`）
  - `style:` コードの動作に影響しない変更（空白、フォーマット等）（例: `style: インデント修正`）
  - `refactor:` リファクタリング（機能追加でもバグ修正でもない）（例: `refactor: サービス層の共通処理を抽出`）
  - `test:` テストの追加・修正（例: `test: 門徒サービスのユニットテスト追加`）
  - `chore:` ビルドプロセスや補助ツールの変更（例: `chore: 依存パッケージ更新`）
- PRD.md や README.md の更新も含む場合は、主な変更内容に合わせた type を使用
- コミット作成時は、AIが自動的にこの形式でメッセージを生成する

### コミット・プッシュ前のドキュメント整合性チェック（必須）
- **コミットを実行する前に、必ず以下の3点を照合する。** これはユーザーからコミットを依頼された場合も、AIからコミットを提案する場合も同様。照合せずにコミットを実行・提案してはならない。
- **照合手順**:
  1. **PRD.md**: 変更したコードに対応する画面モック・仕様記述を読み、実装と乖離がないか確認する。UI変更（列の追加・削除、レイアウト変更、表示項目の変更等）は特に注意
  2. **CLAUDE.md**: 新たな実装パターン・ルール化すべき知見がないか確認する
  3. **README.md**: 環境変数・セットアップ手順・開発コマンド・前提条件に影響がないか確認する
- **照合結果の報告**: コミット提案時に「ドキュメント照合結果: PRD/CLAUDE.md/README.md の更新が必要 or 不要」を明示する
- 更新が必要な場合は、**コミット前にドキュメント修正を完了**し、コード変更と一緒にコミットする
- ルール化・仕様化が必要そうな場合は、**コミットの提案をせず、先にルール化・仕様化するかをユーザーに確認する**
- 検討観点:
  1. **PRD.md の仕様追加・変更** が必要か（UIパターン、業務ルール、画面仕様など）
  2. **CLAUDE.md のルール追加** が必要か（実装パターン、コーディング規約、再発防止ルールなど）
- **記載要否の判断基準**: 「ドキュメント（PRD.md + CLAUDE.md + README.md）だけを渡されたAIが、現在のアプリと同じものを再現できるか」を基準にする。ただし全件に適用するとコストが高いため、以下の優先度で判断する:
  - **必ず記載**: 記載がないとAIが間違った実装をするもの（ビジネスルール、データ整合性、API仕様、再発した技術的落とし穴）
  - **記載推奨**: 記載がないとAIが50%以上の確率で違う実装をするもの（UIパターンの統一ルール、バリデーション規約）
  - **記載不要**: 既存コードから推測可能、または影響が軽微なもの（ボタンの文言、細かい余白調整）
- ユーザーの承認後にルール化・仕様化を実施し、それも含めてコミットする

### 横断的変更時の残存チェック
- 名称・概念の変更（例: 役割名の廃止・変更）など横断的な変更を行った場合は、コード・PRD・README の全体を grep し、旧名称の残存がないことを確認してからコミットする

---

## PRDの自動更新

- 仕様変更を伴うコード修正を行った場合は、必ずPRD.mdの該当箇所も併せて更新すること
- PRD.md は **リポジトリルートの PRD.md** を指す（`PRD.md` または `./PRD.md` で参照。絶対パスは環境により変わるため、実務ではルート相対で参照すること）
- コードの修正が完了した後、PRD.mdの対応する仕様記述を修正済みの内容に合わせて書き換える
- PRDの更新対象は仕様の変更・追加・削除があった箇所のみ（無関係な箇所は触らない）

---

## READMEの更新

- **コード・設定の変更が次のいずれかに当たる場合は、同じ変更のなかで README.md も更新すること。** README が実態とずれると、セットアップ失敗・誤った手順の実行・デグレの原因になる。
  - **環境変数**: `.env` に追加・削除・必須/任意の変更があった
  - **セットアップ手順**: インストール・マイグレーション・シード・起動の手順や順序が変わった
  - **開発コマンド**: `package.json` の scripts の追加・削除・意味が変わった（例: `npm run dev` 以外の起動方法が増えた）
  - **前提条件**: Node のバージョン、必須ツール（Docker 等）、外部サービス（Supabase 等）の要否が変わった
  - **ドキュメント・構成**: ドキュメントの場所や役割が変わった、プロジェクトルートの構成が読む人に影響する形で変わった
- 更新するのは **影響する README の該当箇所のみ** とする。無関係な章は触らない。
- 修正・仕様変更の依頼を受けた際は、上記に該当するかどうかを判断し、該当すればコード修正と同時に README を直す。

---

