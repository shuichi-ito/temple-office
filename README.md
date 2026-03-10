# 浄土真宗寺院管理システム（Temple Office）

浄土真宗の寺院・個人事業向けの門徒（檀家）管理システムです。門徒・故人管理、スケジュール（月参り・年回法要等）、徴収管理、年度締め、法要案内ハガキ印刷などをWeb上で一元管理します。

**仕様の詳細は [PRD.md](./PRD.md) を参照してください。** 実装はすべてPRDに基づきます。

---

## 技術スタック

- **フロント**: Next.js 16 (App Router), TypeScript, Tailwind CSS 4, React Hook Form, React Big Calendar, Zod, wanakana（GoogleマップはURLで開くのみ・APIキー不要）
- **バック**: Next.js API Routes, Prisma 6, Auth.js v5, bcrypt, Resend, JSZip
- **DB**: PostgreSQL（Supabase または Railway 推奨）
- **テスト**: Vitest

---

## 前提条件

- Node.js 18.x 以上
- npm または pnpm
- PostgreSQL（ローカル、または Supabase / Railway の接続情報）

---

## セットアップ

**初回のみ**: まだプロジェクトがない場合（`package.json` が存在しない場合）は、PRD 7.1 フェーズ1に従い、先に Next.js プロジェクトをリポジトリルートに作成してから、以下を実行する。

### 1. リポジトリの取得と依存関係のインストール

```bash
cd temple-office
npm install
```

> `npm install` 実行時に、`postinstall` で `prisma generate`（Prismaクライアント生成）、`prepare` で `git config core.hooksPath .githooks`（Gitフック設定）が自動実行されます。これにより、`git pull` で `schema.prisma` が変更された際に `prisma generate` が自動実行される `post-merge` フックが有効になります。

### 2. 環境変数の設定

プロジェクト直下に `.env` を作成し、必要な変数を設定します。  
**項目の一覧と説明は [PRD.md の 8.3 環境変数一覧](./PRD.md#83-環境変数一覧) を参照してください。**

最低限必要なものの例：

```bash
# データベース（必須）
DATABASE_URL="postgresql://..."

# 認証（必須）
NEXTAUTH_SECRET="ランダムな長い文字列"
NEXTAUTH_URL="http://localhost:3000"   # 開発時はローカルURL

# 初期セットアップ用（初回のみ。オーナー作成後に使う）
SETUP_CODE="任意の文字列"

# メール送信（パスワードリセット・バックアップ用）
RESEND_API_KEY="re_xxxx..."
RESEND_FROM_EMAIL="noreply@example.com"

# Vercel Cron 認証（Vercelが自動設定。ローカルでは任意の値）
CRON_SECRET="任意のシークレット"
```

### 3. データベースのマイグレーション

```bash
npx prisma migrate dev
```

### 4. シードデータの投入（徴収金額種別マスタ）

初回セットアップ時に、徴収種別（月参り・法事・葬儀など）を投入する場合：

```bash
npx prisma db seed
```

（PRD 4.6.1 に従い、`prisma/seed.ts` で定義し、既存データは上書きしない設計にします。）

開発用テストユーザーを投入する場合（任意）：

```bash
npm run seed:dev
```

テスト寺院と3ロール分のテストユーザー（admin@test.local / staff@test.local / viewer@test.local、パスワードはすべて `password123`）が作成されます。何度実行しても安全です（冪等）。本番環境では実行しないでください。

### 5. 開発サーバーの起動

```bash
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。初期セットアップ画面またはログイン画面が表示されることを確認する。  
**ユーザーが0件の場合は初期セットアップ画面（`/setup`）が表示され、セットアップコード入力後に最初のオーナー・寺院を登録します。**

---

## 主な開発コマンド

| コマンド | 説明 |
|----------|------|
| `npm run dev` | 開発サーバー起動（ホットリロード） |
| `npm run build` | 本番用ビルド |
| `npm run start` | 本番モードで起動（ビルド後） |
| `npx prisma migrate dev` | マイグレーション作成・適用 |
| `npx prisma db seed` | シード実行（徴収種別など） |
| `npm run seed:dev` | 開発用テストユーザー投入 |
| `npx prisma studio` | DBの内容をGUIで確認 |
| `npm test` | ユニットテスト実行（Vitest） |
| `npm run test:watch` | テストをウォッチモードで実行 |

---

## Vercelデプロイ時の注意

- **環境変数**: Vercel の Settings > Environment Variables に `DATABASE_URL`、`NEXTAUTH_SECRET`、`NEXTAUTH_URL`、`RESEND_API_KEY`、`RESEND_FROM_EMAIL` 等を設定する。`CRON_SECRET` は Vercel が自動設定
- **postinstall**: `npm install` 直後に `prisma generate` が自動実行される（`package.json` の `postinstall` で設定済み）。これがないとビルド時に `@prisma/client` が見つからずエラーになる
- **Cron Jobs**: `vercel.json` で月次バックアップ用の Cron を定義済み。詳細は PRD 2.5 参照

---

## ドキュメント

| ファイル | 内容 |
|----------|------|
| [PRD.md](./PRD.md) | 製品要件定義・仕様・画面・DB・実装優先順位のすべて |
| [CLAUDE.md](./CLAUDE.md) | 実装ルール・PRD更新ルール・AI実装時のルール |
| [docs/USER_MANUAL.md](./docs/USER_MANUAL.md) | ユーザーマニュアル（操作ガイド） |

---

## ライセンス・利用

このプロジェクトの利用条件はリポジトリ管理者に確認してください。

---

**READMEの保守**: 環境変数・セットアップ手順・開発コマンド・前提条件などがコードとともに変わった場合は、[CLAUDE.md](./CLAUDE.md) の「READMEの更新」に従い、README.md の該当箇所も同時に更新する。
