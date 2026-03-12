# アーキテクチャ・Prismaパターン

## アーキテクチャの遵守

- PRD 2.4 のディレクトリ構成とレイヤ責務を守る。Controller は HTTP のみ、Service にビジネスロジック、Repository に Prisma のみ
- `features/*` の public API は各 `index.ts` からだけ export する。他から `*.service.ts` などを直接 import しない
- 論理削除・権限チェック・年度締め制限など、PRD 3.4 のデータ整合性ルールを API で必ず満たす

## Prisma クエリの注意点

- `prisma.ts` の `$extends` で論理削除フィルタを実装しているが、`findUnique` + `include` の組み合わせでフィルタが正しく動作しないケースがある
- ID で1件取得する場合は `findFirst({ where: { id } })` を使う（`findFirst` は `$extends` の `where` 自動付与が確実に動作する）
- `$extends` の論理削除フィルタは `findMany`, `findFirst`, `findUnique`, `count`, `groupBy`, `aggregate` に対応済み。新しい Prisma クエリメソッド（`$queryRaw` 等）を使う場合は `deletedAt` フィルタを手動で追加すること

## トランザクションの規約（AsyncLocalStorage パターン）

- **repository 関数では `prisma` を直接使わず `getClient()` を使う**: `import { getClient } from '@/lib/prisma'` でインポートし、`getClient().model.operation()` で呼び出す。これにより `withTransaction()` 内から呼ばれた場合に自動的にトランザクションに参加する
- **複数テーブルへの書き込みを伴う service 関数は `withTransaction()` で囲む**: `import { withTransaction } from '@/lib/prisma'` でインポートし、`return withTransaction(async () => { ... })` で囲む
- **`import prisma from '@/lib/prisma'` は使用禁止**: 既存コードはすべて `getClient()` に移行済み。新規コードでも `prisma` を直接インポートしない
- **ネスト安全**: `withTransaction()` 内でさらに `withTransaction()` を呼んでも、内側は外側のトランザクションを再利用する（二重トランザクションにならない）
- **読み取り専用の操作にはトランザクション不要**: 一覧取得・詳細取得など読み取りのみの関数は `withTransaction()` で囲まなくてよい

## Prisma 更新時の undefined / null の使い分け

- Prisma の `update()` に渡すオブジェクトで、`undefined` は **「このフィールドを更新しない」** と解釈される（フィールドがスキップされる）
- `null` は **「このフィールドを NULL に更新する」** と解釈される
- optional フィールド（memo 等）をクリアしたい場合は、`undefined` ではなく **`null` を明示的に渡す**こと
- フロントエンドで `value || undefined` としてしまうと空文字が `undefined` に変換されてクリアできないバグになる。クリアさせたい場合は `value || null` を使う
- サービス層で「変更なし / クリア / 値セット」の3パターンを扱う場合は、`undefined` → 変更なし、`null` → クリア、`string` → 値セット のパターンを採用する

## Prisma クライアントの自動再生成（Git フック）

- `git pull` / `git merge` で `prisma/schema.prisma` が変更された場合、`post-merge` フックが自動で `prisma generate` を実行する
- フックは `.githooks/post-merge` に定義。`npm install` 時に `prepare` スクリプトで `git config core.hooksPath .githooks` が設定される
- **新しい開発環境をセットアップした場合**: `npm install` を実行すればフックパスが自動設定される
- **`schema.prisma` を変更するPRをマージした後**: フックが自動実行されるため、手動の `prisma generate` は不要

## Vercel ビルド時の注意

- `useSearchParams()` を使うコンポーネントは必ず `<Suspense>` で囲む（ビルド時に Suspense 境界を要求するエラーが出る）
- サードパーティSDK（Resend 等）をモジュールトップレベルで `new` しない。ビルド時に環境変数が未定義でクラッシュするため、遅延初期化パターン（関数内で初回呼び出し時に生成）を使う
- `postinstall` スクリプトに `prisma generate` が必須（Vercel の npm install 直後に Prisma クライアントを生成するため）

## 開発サーバーの常時起動

- セッション開始時にポート3000でサーバーが起動しているか確認し、停止していれば `npm run dev` をバックグラウンドで起動する
- Prismaスキーマ変更や`.next`キャッシュ削除でサーバーが落ちた場合は、即座に再起動する
- **Prismaスキーマ変更（カラム追加・削除等）を行った場合は、必ず以下を順番に実行する**:
  1. マイグレーション作成・適用（`prisma migrate deploy`）
  2. `npx prisma generate`（Prismaクライアント再生成）
  3. devサーバーを停止 → `.next` キャッシュ削除（`rm -rf .next`） → devサーバー再起動
  - `.next` キャッシュに古いPrismaクライアントが残ると「column does not exist」ランタイムエラーが発生する。`prisma generate` だけでは不十分で、キャッシュ削除+再起動が必須
