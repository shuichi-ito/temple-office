# 実装ルール

## プロジェクト概要
- **用途**: 小規模寺院向け門徒・スケジュール・お布施管理アプリ（1〜5ユーザー）
- **技術スタック**: Next.js 15 (App Router) / TypeScript / Tailwind CSS / PostgreSQL (Supabase) / Prisma ORM / Auth.js v5
- **デプロイ**: Vercel Free Plan（サーバーレス関数 10秒タイムアウト制限あり）
- **仕様書**: PRD.md（実装の唯一の情報源）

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

## AI実装時のルール（Cursor / Claude Code）

### 仕様の参照
- **仕様の唯一の情報源はPRD.md**とする。実装前に該当するPRDの節（目次のリンク先）を確認し、そこに書かれている内容に厳密に従う。
- 曖昧な点やPRDにない振る舞いが出てきたら、推測で実装せず「PRDの〇〇に記載がありません。〇〇でよいか確認したい」と質問する。

### 依頼の単位とスコープ
- 依頼は **1機能・1フェーズ内の小さい塊** で行うとよい（例：「PRD 4.3.1 門徒一覧のAPIと画面を実装」「PRD 4.1.1 初期セットアップ画面のみ」）。
- その依頼で **触るファイル・ディレクトリ** を明示すると、余計な変更が減る（例：「`src/features/parishioner` と `src/app/api/parishioner` のみ変更」）。
- PRD 第7章のフェーズ順を守る。今のフェーズで触らない機能のコードは書かない。

**依頼例**（参考）:
- 「PRD 4.3.1 門徒一覧に従い、GET /api/parishioner の API と /parishioner の一覧画面を実装して。変更は src/features/parishioner と src/app/api/parishioner および src/app/(dashboard)/parishioner に限定する。」

### アーキテクチャの遵守
- PRD 2.4 のディレクトリ構成とレイヤ責務を守る。Controller は HTTP のみ、Service にビジネスロジック、Repository に Prisma のみ。
- `features/*` の public API は各 `index.ts` からだけ export する。他から `*.service.ts` などを直接 import しない。
- 論理削除・権限チェック・年度締め制限など、PRD 3.4 のデータ整合性ルールを API で必ず満たす。

### コード品質
- 日本語のユーザー向けメッセージ・ラベル・バリデーションエラーは日本語で書く。
- 複雑なロジック（年回計算、会計年度、月参り生成など）には日本語コメントを残す。
- 既存の命名・フォーマット（キャメルケース、ファイル名の規則）に揃える。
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

### 検証コマンド
- **フル検証**（機能追加・ロジック変更・スキーマ変更時）:
  `npx tsc --noEmit` → `npm run lint` → `npm run test` → `npm run build`
- **軽量検証**（文言修正・スタイル変更・ドキュメントのみの変更時）:
  `npx tsc --noEmit` のみ
- どちらを実行するかはAIが変更内容から判断する。フォーマットエラーは `npm run format` で自動修正してよい

### 実装後のテスト（必須）
- **機能実装・機能変更を行った場合は、コミット提案前に以下の検証をすべて行う**:
  1. 検証コマンド（上記）を実行し、エラーゼロを確認
  2. プレビューサーバーでの動作確認:
     - 変更した画面のUI表示（スクリーンショットで確認）
     - 変更したAPIの正常系レスポンス（`preview_eval` の `fetch` で確認）
     - 境界値テスト: 日付（月末日・うるう年・TZ境界・年またぎ）、数値（0, null, 最大値）など
  3. サーバーエラー・コンソールエラーがゼロであることを確認
- テストで発見したバグは修正してからコミットする
- テスト結果のサマリーをコミット提案時に報告する

### スコープの厳守
- 依頼された機能に直接関係するファイルのみ変更する
- 変更対象のファイル内で見つけた軽微な問題（typo、未使用import等）はついでに修正してよい
- 変更対象外のファイルに問題を発見した場合は、修正せず報告する（「〇〇にも問題がありますが、今回のスコープ外です。別途対応しますか？」）
- 依頼に含まれないリファクタリングは行わない

### エラー時のリカバリ
- 同じアプローチで2回連続失敗した場合は、リトライせず原因を再分析する
- 原因が特定できない場合はユーザーに状況を報告し、判断を仰ぐ
- 「とりあえず動く」回避策より、根本原因の特定を優先する

### 依存パッケージの追加
- 新しいnpmパッケージの追加はユーザーに確認してから実行する
- package.json に既にあるパッケージのみ使用する。存在しないライブラリを推測でimportしない

### コミット・プッシュのタイミング
- **コミットおよびプッシュは、ユーザーから明示的に指示があったときのみ実行する**
- コード修正が完了しても、指示がない限り自動でコミット・プッシュしてはならない
- ユーザーから「コミットして」「プッシュして」「コミット＆プッシュして」などの指示を受けてから実行する
- 変更完了後の返答では、コミット・プッシュに関する案内（「コミットが必要な場合はお知らせください」等）は **返答の最後の文** に記載する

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

### 権限チェック画面のUIパターン
- APIが403を返す画面では、エラーメッセージ（「権限がありません」等）のみ表示する
- エラー時はアクションボタン（新規登録・編集・削除等）を非表示にする
- エラー時に「データが登録されていません」等の空データメッセージを表示しない

### 横断的変更時の残存チェック
- 名称・概念の変更（例: 役割名の廃止・変更）など横断的な変更を行った場合は、コード・PRD・README の全体を grep し、旧名称の残存がないことを確認してからコミットする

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

### フィードバックUI の規約
- **エラー通知**: フォーム送信のエラー（API 失敗・バリデーション）は `showToast(message, 'error')` で表示する。インラインの `serverError` state + JSX は使わない
- **確認ダイアログ**: ユーザーに判断を求めるダイアログ（月忌日変更、月参りOFF確認など）は `fixed inset-0 z-50` のモーダルオーバーレイで実装する。インライン（フォーム内埋め込み）は使わない（スクロール位置に依存して見落とされるため）

### 無効化と論理削除の区別
- `isActive = false`（無効化）と `deletedAt` セット（論理削除）は別概念。混同しない
- **無効化**: `isActive = false` のみ更新。`deletedAt` はセットしない。一覧に表示され続け、再有効化が可能
- **論理削除**: `deletedAt` をセット。`$extends` により一覧から消える。復元不可
- 「無効化ボタン」の実装で `softDelete` 系関数を呼ばないこと

### Prisma クエリの注意点
- `prisma.ts` の `$extends` で論理削除フィルタを実装しているが、`findUnique` + `include` の組み合わせでフィルタが正しく動作しないケースがある
- ID で1件取得する場合は `findFirst({ where: { id } })` を使う（`findFirst` は `$extends` の `where` 自動付与が確実に動作する）

### Prisma 更新時の undefined / null の使い分け
- Prisma の `update()` に渡すオブジェクトで、`undefined` は **「このフィールドを更新しない」** と解釈される（フィールドがスキップされる）
- `null` は **「このフィールドを NULL に更新する」** と解釈される
- optional フィールド（memo 等）をクリアしたい場合は、`undefined` ではなく **`null` を明示的に渡す**こと
- フロントエンドで `value || undefined` としてしまうと空文字が `undefined` に変換されてクリアできないバグになる。クリアさせたい場合は `value || null` を使う
- サービス層で「変更なし / クリア / 値セット」の3パターンを扱う場合は、`undefined` → 変更なし、`null` → クリア、`string` → 値セット のパターンを採用する

### 詳細画面の共通UIパターン
- 備考（memo）は基本情報セクションの `<dl>` グリッド内にインライン表示する（独立した `<section>` にしない）
- 備考は常に表示する（条件付きレンダリング `{xxx.memo && ...}` にしない）
- 備考が空・null・スペースのみの場合は「なし」と表示する（`{xxx.memo?.trim() || 'なし'}`）

### 権限チェックの一元管理（src/lib/role.ts）
- 権限チェック関数（`canViewParishioner` 等）は `src/lib/role.ts` に一元定義する。各 service ファイルに個別定義しない
- `PERMISSION_MAP` がどのロールがどの権限を持つかの **唯一の定義**。新しい権限を追加する場合はここに1行追加する
- 新しいロールを追加する場合は `ROLES` 配列・`ROLE_LABELS`・`ROLE_BADGE_STYLES` に追加し、`PERMISSION_MAP` の各権限に必要に応じてロールを追加する
- route.ts からの権限関数 import は `@/lib/role` から行う（`@/features/*/service` からではない）
- UI でのロール表示ラベル・バッジスタイルも `@/lib/role` の `ROLE_LABELS` / `ROLE_BADGE_STYLES` を使う（ローカル定義しない）
- `user.service.ts` の `user.role === 'manager'`（最後の管理者削除防止）はドメインロジックであり、権限チェックではないため `role.ts` の対象外

### route.ts の実装パターン（api-utils ヘルパー）
- 新規 route.ts を作成する際は `src/lib/api-utils.ts` のヘルパー関数を使う。認証・バリデーション・エラー処理を直書きしない
- **`requireAuth(permissionFn?)`**: セッション取得 + 権限チェック。未認証→401、権限なし→403 を返す
  ```ts
  const authResult = await requireAuth(canViewParishioner);
  if (!authResult.ok) return authResult.response;
  const { session } = authResult;
  ```
- **`validateBody(body, schema)`**: Zod バリデーション。失敗→400（issues 配列）を返す
  ```ts
  const validation = validateBody(body, createParishionerSchema);
  if (!validation.ok) return validation.response;
  // validation.data は型安全
  ```
- **`handleError(error, mapping?, defaultStatus?)`**: catch ブロック用。キーワード→ステータスのマッピングで HTTP ステータスを決定
  ```ts
  catch (error) {
    return handleError(error, [['見つかりません', 404], ['締め済み', 403]]);
  }
  ```
- 認証不要のエンドポイント（setup, password-reset）では `requireAuth` を省略し、`validateBody` と `handleError` のみ使用する
- `import { auth } from '@/lib/auth'` を route.ts で直接使わない（`requireAuth` 経由で使う）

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

### 楽観的ロック（Optimistic Locking）の実装パターン
- 全 PATCH エンドポイントに `updatedAt` ベースの競合検出を適用する（PRD 3.4.9）
- **サービス層**: edit 関数に `clientUpdatedAt?: string` 引数を追加し、既存レコード取得後に `assertNotStale(existing.updatedAt, clientUpdatedAt)` を呼ぶ（`src/lib/optimistic-lock.ts`）
- **APIルート層**: リクエストボディから `updatedAt` を **Zod バリデーション前に** 分離（`const { updatedAt: clientUpdatedAt, ...data } = body`）し、サービスに渡す。`handleError` に `['他のユーザー', 409]` マッピングを追加
- **フロントエンド**: GET レスポンスの `updatedAt` を `useRef` で保持し、PATCH リクエストのボディに `updatedAt` として含める
- `clientUpdatedAt` が未送信の場合はチェックをスキップする（後方互換性を維持）
- 新しい編集エンドポイントを追加する場合もこのパターンに従うこと

### Vercelビルド時の注意
- `useSearchParams()` を使うコンポーネントは必ず `<Suspense>` で囲む（ビルド時に Suspense 境界を要求するエラーが出る）
- サードパーティSDK（Resend 等）をモジュールトップレベルで `new` しない。ビルド時に環境変数が未定義でクラッシュするため、遅延初期化パターン（関数内で初回呼び出し時に生成）を使う
- `postinstall` スクリプトに `prisma generate` が必須（Vercel の npm install 直後に Prisma クライアントを生成するため）

### 月参りスケジュールの仮想化パターン
- 月参り（`scheduleType = 'monthly'`）は `ScheduleTemplate` のルール（`repeatDay`, `effectiveFrom`, `effectiveUntil`）から動的計算する。将来の月参りはDBに保存しない
- DBに保存するのは **完了済み**（`isCompleted = true`）と **例外**（`exceptionType = 'RESCHEDULED'` or `'CANCELLED'`）のみ
- 年回・七日法要・百箇日は従来通りDB保存（仮想化の対象外）
- **仮想スケジュールID**: `virtual-{templateId}-{yyyy}-{mm}` 形式。`isVirtualId(id)` で判定
- **仮想スケジュールの編集**: `createMonthlyException({ exceptionType: 'RESCHEDULED' })` で例外レコードを作成
- **仮想スケジュールのキャンセル**: `createMonthlyException({ exceptionType: 'CANCELLED' })` で例外レコードを作成
- **仮想スケジュールの完了**: `materializeVirtualSchedule()` でまず実レコード化してから、通常の完了ロジックを実行
- **フロントエンド**: 仮想IDの場合は楽観的ロック（`updatedAt`）をスキップ。編集/キャンセル/完了後にレスポンスのIDが変わった場合は `router.replace` でリダイレクト
- **`getSchedules` の3クエリパターン**: (1)月参り以外をDB検索 (2)月参りテンプレート取得 (3)月参り実レコード取得 → 仮想計算＋マージ＋結合ソート。N+1問題を回避
- **テンプレート範囲検索**: `findMonthlyTemplatesForRange` は `effectiveFrom`/`effectiveUntil` と日付範囲の重なりで検索し、`isActive` でフィルタしない（`effectiveUntil` で制御するため）
- **門徒の `monthlyVisitEnabled` トグル**: OFF→ON でテンプレートがなければ新規作成、ON→OFF で既存テンプレートの `effectiveUntil` を設定
- **門徒削除時のスケジュールカウント**: 非月参りDBスケジュール数 + 有効な月参りテンプレート数の合計でチェック（仮想月参りはDBにないため）

### 新規ファイル作成時のお手本
- 新しい feature ディレクトリ: `src/features/parishioner/` を参考にする
- 新しい API route: `src/app/api/parishioner/[id]/route.ts` を参考にする
- 新しい一覧画面: `src/app/(dashboard)/parishioner/page.tsx` を参考にする
- 新しい詳細画面: `src/app/(dashboard)/parishioner/[id]/page.tsx` を参考にする
- 新しい編集画面: `src/app/(dashboard)/parishioner/[id]/edit/page.tsx` を参考にする

### CLAUDE.md の育て方
- AIが同じミスを繰り返したら、その対策を **1行でもよいのでこのファイルに追記**する（例：「門徒一覧の取得では必ず論理削除済みを除外する」）。
- 「こうしてほしかった」がはっきりしたら、具体的なルールとして書く。抽象的な禁止だけより、「〇〇のときは△△する」の形が効く。
- ルールが増えすぎたら「PRDの自動更新」「AI実装時のルール」のように見出しで分けておく。
