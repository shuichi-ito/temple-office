# PRD: 浄土真宗寺院管理システム

## バージョン情報
- **バージョン**: v1.0.4
- **最終更新日**: 2026年2月16日
- **作成者**: Claude with User

---

## 目次
1. [プロジェクト概要](#1-プロジェクト概要)
2. [技術スタック](#2-技術スタック)
3. [データベース設計](#3-データベース設計)
4. [機能要件](#4-機能要件)
5. [画面設計](#5-画面設計)
6. [非機能要件](#6-非機能要件)
7. [実装の優先順位](#7-実装の優先順位)
8. [補足資料](#8-補足資料)

---

**実装時の注意**: 機能ごとに、この文書の該当する章・節（目次リンク先）を参照し、そこに書かれた仕様に厳密に従うこと。曖昧な点は推測で実装せず、確認すること。

---

## 1. プロジェクト概要

### 1.1 目的
浄土真宗の寺院および個人事業として活動するお坊さん向けの門徒（檀家）管理システムを構築する。従来の手書き手帳による管理をWeb上で効率化し、スケジュール管理、お布施管理、法要案内などを一元管理する。

### 1.2 対象ユーザー
- **主要ユーザー**: 浄土真宗の住職、副住職
- **副次ユーザー**: 家族、事務員、フリーランスのお坊さん
- **利用人数**: 数名程度（小規模チーム）
- **技術レベル**: ITに詳しくないユーザーを想定

### 1.3 主要機能
- 門徒（檀家）管理
- 故人管理
- 訪問スケジュール管理（月参り、年回法要、七日法要など）
- お布施金額の管理・集計
- 年度締め機能（会計管理）
- 法要案内ハガキ印刷
- データのインポート・エクスポート（バックアップ）
- Googleマップ連携（墓の場所表示）
- ユーザー・権限管理

### 1.4 特記事項
- **宗派**: 浄土真宗（用語・慣習に準拠）
- **複数寺院対応**: 兄弟で別々の寺院を運営しているケースに対応（各ユーザーは1つの寺院に所属）
- **データ共有**: 寺院間で特定の門徒データを共有可能（`isShared = true` の門徒は全寺院から閲覧・編集可能）
- **会計管理**: 寺院ごとに会計は完全分離
- **長期スケジュール**: 月参りはテンプレートルールから動的計算（仮想化）、年回等は事前生成

---

## 2. 技術スタック

### 2.1 フロントエンド
- **Next.js 16** (App Router)
- **TypeScript**
- **Tailwind CSS 4**
- **React Hook Form** (フォーム処理)
- **React Big Calendar** (カレンダー表示)。月・週・日表示とクリックで詳細表示を実現。必要に応じて FullCalendar への差し替えを検討可能。
- **Zod 4** (バリデーション)
- **wanakana** (カタカナ→ひらがな変換・ふりがな検索)
- **Googleマップ連携**: 住所・霊園名から検索用URLを生成し、別タブで開くのみ。Maps JavaScript API は使用しないため **API キー不要**。

### 2.2 バックエンド
- **Next.js API Routes**
- **Prisma 6** (ORM)
- **Auth.js** (認証)。**v5** を採用し、Next.js 16 向けの公式ガイド（Route Handlers 等）に従って実装する。Credentials プロバイダで自前の User テーブル（bcrypt）と連携。
- **bcrypt** (パスワードハッシュ化)
- **Resend** (メール送信 - パスワードリセット、バックアップ送信)

### 2.3 データベース
- **PostgreSQL** (Supabase または Railway)

### 2.3.1 テスト
- **Vitest** (ユニットテスト)

### 2.4 アーキテクチャ
**NestJS風のレイヤ構造をNext.jsで実現**：

> **設計方針メモ**:
> LaravelのMVC+Sパターンと概念がほぼ1対1で対応しており、Laravelの経験があれば読みやすい構成。
> Next.jsの純粋な思想（コンポーネント内でDB直呼び）からは外れるが、ビジネスロジックが複雑なアプリでは
> レイヤ分離することで保守性・AIコーディング安定性が大幅に向上する。DIは使わずimportで代用（軽量版NestJS）。

```
src/
├── app/
│   ├── api/
│   │   ├── parishioner/         # 門徒API（CRUD、検索、共有門徒取得）
│   │   │   └── route.ts         # Controller（リクエスト受付・レスポンス返却のみ）
│   │   ├── deceased/            # 故人API（CRUD、スケジュール自動生成トリガー）
│   │   ├── schedule/            # スケジュールAPI（一覧・完了・キャンセル・再生成）
│   │   └── offering/            # お布施記録API（CRUD・集計・CSV出力）
│   └── (dashboard)/             # 画面（App Routerのページコンポーネント）
├── features/
│   ├── parishioner/
│   │   ├── parishioner.validation.ts  # Zodバリデーション（入力値の検証ルール）
│   │   ├── parishioner.types.ts       # 型定義・DTO（Service/Controller間のデータ契約）
│   │   ├── parishioner.service.ts     # ビジネスロジック（月参り自動設定・共有判定等）
│   │   ├── parishioner.repository.ts  # DB操作（Prismaクエリのみ、ロジックなし）
│   │   └── index.ts                   # public APIのみexport（内部実装は外部に漏らさない）
│   ├── deceased/                # 故人管理（スケジュール自動生成・年回計算ロジック）
│   ├── schedule/                # スケジュール管理（月参り仮想化・日付調整・例外管理）
│   └── offering/                # お布施管理（年度計算・締め判定・CSV生成）
├── lib/
│   ├── prisma.ts                # Prismaクライアントのシングルトン（server-only）
│   ├── auth.ts                  # Auth.js設定（セッション・JWT・ロール判定）
│   └── mailer.ts                # Resendメール送信（パスワードリセット・バックアップ送信）
└── prisma/
    └── schema.prisma            # DBスキーマ定義（単一の信頼できる情報源）
```

**レイヤ責務**：
- **Controller (route.ts)**: HTTP責務のみ（バリデーション呼び出し・Serviceへの委譲・レスポンス整形）
- **Service**: ビジネスロジック100%（外部I/Oの呼び出し窓口も担う）
- **Repository**: DBアクセスのみ（Prismaクエリを閉じ込め、Serviceはテーブル構造を知らない）
- **Validation**: Zodによる入力検証（Controller層で使用）
- **Types**: 型定義・DTO（レイヤ間のデータ契約）
- **mailer.ts**: メール送信の外部I/O（Serviceから呼び出す）

**トランザクション管理**：
- 複数テーブルをまたぐ操作（スケジュール完了＋お布施記録作成など）はService層で `prisma.$transaction()` を使用

**API 設計方針**:
- 一覧: `GET /api/{リソース}`（例: `/api/parishioner`）
- 登録: `POST /api/{リソース}`
- 詳細: `GET /api/{リソース}/[id]`
- 更新: `PATCH /api/{リソース}/[id]`
- 削除: `DELETE /api/{リソース}/[id]`（論理削除）
- リソースは parishioner, deceased, schedule, offering, temple, offering-type, user, fiscal-year 等。検索パラメータはクエリで渡す。例外（例: スケジュール完了は POST /api/schedule/[id]/complete など）は機能要件に従う。

### 2.5 デプロイ環境
- **推奨**: Vercel (Next.js) + Supabase (PostgreSQL)
- **代替**: Railway (All-in-one)
- **想定規模**: 月数千リクエスト、DB容量数MB（数年で数十MB）
- **初期**: Vercel Free + Supabase Freeで十分

**Vercel Cron Jobs**:
- 無料プラン（Hobby）では 1日1回までの実行に制限。本システムのバックアップは「毎月1日 朝6:00 JST」（月1回）のため問題なし
- Cronの設定は `vercel.json` に記述する（例: `"schedule": "0 21 1 * *"` ← UTC 21:00 = JST 6:00）

### 2.6 メール送信
- **Resend** を使用（月3,000通の無料枠）
- パスワードリセット、バックアップ送信に使用
- 環境変数: `RESEND_API_KEY`

### 2.7 バックアップ戦略
1. **月次自動CSVエクスポート**（全テーブル）→ 管理者のメールアドレスに送信（パスワードなしのZIP）
   - トリガー: Vercel Cron Jobs（毎月1日 朝6:00 JST）
   - 送信先: roleが"manager"の全ユーザーのメールアドレス
   - メール送信: Resendを使用
2. **週次DB全体バックアップ**（Supabase/Railwayの機能）
3. **月次手動確認**（バックアップから復元テスト）

---

## 3. データベース設計

### 3.1 ER図

```mermaid
erDiagram
    Temple ||--o{ Parishioner : "所属"
    Temple ||--o{ User : "所属"
    Temple ||--o{ FiscalYearClosing : "年度締め"
    
    Parishioner ||--o{ Deceased : "紐づく"
    Parishioner ||--o{ Schedule : "スケジュール"
    Parishioner ||--o{ Offering : "お布施"
    
    Deceased ||--o{ Schedule : "スケジュール"
    Deceased ||--o{ Offering : "お布施"
    
    ScheduleTemplate ||--o{ Schedule : "生成"
    Schedule ||--o| Offering : "紐づく"
    
    OfferingType ||--o{ Offering : "種別"
    
    User ||--o| UserPermission : "権限"
    User ||--o{ PasswordResetToken : "パスワードリセット"
```

### 3.2 テーブル定義（Prisma Schema）

```prisma
// ========================================
// 寺院（Temple）
// ========================================
model Temple {
  id                    String    @id @default(uuid())

  // 基本情報
  name                  String    // 寺院名（例：「○○寺」or「個人事業 △△」）
  nameKana              String    // 寺院名（ふりがな・ひらがな）
  type                  String    // 寺院種別（"temple" / "personal"）

  // 連絡先
  postalCode            String?   // 郵便番号
  address               String?   // 住所
  phoneNumber           String?   // 電話番号

  // 会計年度設定
  fiscalYearStartMonth  Int       // 会計年度開始月（1-12）

  // その他
  memo                  String?   // 備考欄

  // リレーション
  parishioners          Parishioner[]
  users                 User[]
  scheduleTemplates     ScheduleTemplate[]
  schedules             Schedule[]
  offerings             Offering[]
  fiscalYearClosings    FiscalYearClosing[]

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String
  deletedAt             DateTime?
  deletedBy             String?

  @@map("temples")
}

// ========================================
// 門徒（Parishioner）
// ========================================
model Parishioner {
  id                    String    @id @default(uuid())
  templeId              String    // 主所属寺院ID

  // 基本情報
  familyName            String    // 姓
  familyNameKana        String    // 姓（ふりがな・ひらがな）
  givenName             String?   // 名
  givenNameKana         String?   // 名（ふりがな・ひらがな）

  // 連絡先
  postalCode            String?   // 郵便番号
  address               String    // 住所
  phoneNumber           String?   // 電話番号

  // 継承者情報
  successorName         String?   // 継承者名
  successorPhone        String?   // 継承者電話番号

  // 月参り設定
  monthlyMemorialDay    Int?      // 月忌日（1-31、NULLなら月参りなし）
  monthlyVisitEnabled   Boolean   @default(false) // 月参り有効/無効
  // ※ 月参りスケジュールはScheduleTemplateのルールから動的計算（仮想化）する。DBには完了済み・例外のみ保存。
  // ※ 門徒詳細画面から月忌日を手動変更する際は、UIで「運用開始日」を入力させ、旧テンプレートを終了し新テンプレートを作成する。

  // データ共有設定
  isShared              Boolean   @default(false) // 他の寺院と共有するか（trueなら全寺院から閲覧・編集可能）

  // その他
  memo                  String?   // 備考欄

  // リレーション
  temple                Temple    @relation(fields: [templeId], references: [id])
  deceased              Deceased[]
  scheduleTemplates     ScheduleTemplate[]
  schedules             Schedule[]
  offerings             Offering[]

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String
  deletedAt             DateTime?
  deletedBy             String?

  @@map("parishioners")
  @@index([templeId])
  @@index([familyNameKana])
}

// ========================================
// 故人（Deceased）
// ========================================
model Deceased {
  id                    String    @id @default(uuid())
  parishionerId         String    // 門徒ID

  // 基本情報
  secularName           String    // 俗名
  secularNameKana       String    // 俗名（ふりがな・ひらがな）
  buddhistName          String    // 法名
  birthDate             DateTime? // 生年月日（享年計算用）
  deathDate             DateTime  // 命日
  gender                String    // 性別（"male" / "female" / "other"）

  // 墓の情報
  gravePostalCode       String?   // 墓の郵便番号
  graveAddress          String?   // 墓の住所
  graveCemeteryName     String?   // 霊園名

  // 七日法要設定（個別）
  performShonichi       Boolean   @default(false) // 初七日を実施するか
  performFutananoka     Boolean   @default(false) // 二七日を実施するか
  performMinanoka       Boolean   @default(false) // 三七日を実施するか
  performYonanoka       Boolean   @default(false) // 四七日を実施するか
  performItsunanoka     Boolean   @default(false) // 五七日を実施するか
  performMunanoka       Boolean   @default(false) // 六七日を実施するか
  performNanananoka     Boolean   @default(false) // 七七日（四十九日）を実施するか

  // 法要設定
  performHyakkaichi     Boolean   @default(false) // 百箇日を実施するか

  // 年回設定（個別）
  nenka1st              Boolean   @default(false) // 1周忌を実施するか
  nenka3rd              Boolean   @default(false) // 3回忌を実施するか
  nenka7th              Boolean   @default(false) // 7回忌を実施するか
  nenka13th             Boolean   @default(false) // 13回忌を実施するか
  nenka17th             Boolean   @default(false) // 17回忌を実施するか
  nenka23rd             Boolean   @default(false) // 23回忌を実施するか
  nenka27th             Boolean   @default(false) // 27回忌を実施するか
  nenka33rd             Boolean   @default(false) // 33回忌を実施するか
  nenka50th             Boolean   @default(false) // 50回忌を実施するか

  // その他
  memo                  String?   // 備考欄

  // リレーション
  parishioner           Parishioner @relation(fields: [parishionerId], references: [id])
  scheduleTemplates     ScheduleTemplate[]
  schedules             Schedule[]
  offerings             Offering[]

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String
  deletedAt             DateTime?
  deletedBy             String?

  @@map("deceased")
  @@index([parishionerId])
  @@index([deathDate])
}

// ========================================
// スケジュールマスタ（ScheduleTemplate）
// 繰り返しルールを定義
// ========================================
model ScheduleTemplate {
  id                    String    @id @default(uuid())
  templeId              String    // 寺院ID
  parishionerId         String?   // 門徒ID（月参りの場合）
  deceasedId            String?   // 故人ID（年回・七日法要の場合）

  // スケジュール種別
  scheduleType          String    // "monthly" / "nenka" / "sevendays" / "hyakkaichi"

  // 繰り返しルール
  repeatPattern         String?   // "monthly" / "yearly" / null（単発）
  repeatDay             Int?      // 月参りの場合：日（1-31）

  // 年回法要の場合
  nenkaType             String?   // "1st" / "3rd" / "7th"...（年回種別）

  // 七日法要の場合
  sevenDaysType         String?   // "shonichi"(初七日) / "ninichi"(二七日)...

  // 有効期間
  effectiveFrom         DateTime  // この日から有効
  effectiveUntil        DateTime? // この日まで有効（NULLなら無期限）
  isActive              Boolean   @default(true) // 有効/無効

  // その他
  memo                  String?   // 備考

  // リレーション
  temple                Temple       @relation(fields: [templeId], references: [id])
  parishioner           Parishioner? @relation(fields: [parishionerId], references: [id])
  deceased              Deceased?    @relation(fields: [deceasedId], references: [id])
  schedules             Schedule[]

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String
  deletedAt             DateTime?
  deletedBy             String?

  @@map("schedule_templates")
  @@index([templeId])
  @@index([parishionerId])
  @@index([deceasedId])
}

// ========================================
// スケジュール実体（Schedule）
// 実際の個別予定
// ========================================
model Schedule {
  id                    String    @id @default(uuid())
  templateId            String?   // スケジュールマスタID（単発の場合はNULL）
  templeId              String    // 主管理寺院ID
  parishionerId         String?   // 門徒ID
  deceasedId            String?   // 故人ID

  // スケジュール情報
  scheduleType          String    // "monthly" / "nenka" / "sevendays" / "hyakkaichi" / "custom"
  scheduledDate         DateTime  // 予定日（JST）
  scheduledTime         String?   // 予定時刻（"HH:mm" 形式、null=未設定。自動生成時は null）

  // 表示用ラベル
  label                 String    // 表示名（例：「初七」「二七」「月忌」「3回忌」）

  // ステータス
  isActive              Boolean   @default(true)  // キャンセル可能
  isCompleted           Boolean   @default(false) // 実施済みかどうか
  completedAt           DateTime? // 実施日時
  isModified            Boolean   @default(false) // テンプレートから修正されたか（例外）

  // 仮想スケジュール例外管理（月参り仮想化用）
  exceptionType         String?   // "RESCHEDULED" | "CANCELLED" | null
  originalDate          DateTime? // 例外が置き換える元の仮想スケジュール日付

  // お布施情報（紐づけ）
  offeringId            String?   @unique // お布施記録ID（1対1）

  // その他
  memo                  String?   // 備考

  // リレーション
  template              ScheduleTemplate? @relation(fields: [templateId], references: [id])
  temple                Temple            @relation(fields: [templeId], references: [id])
  parishioner           Parishioner?      @relation(fields: [parishionerId], references: [id])
  deceased              Deceased?         @relation(fields: [deceasedId], references: [id])
  offering              Offering?         @relation(fields: [offeringId], references: [id])

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String
  deletedAt             DateTime?
  deletedBy             String?

  @@map("schedules")
  @@index([templeId, scheduledDate])
  @@index([parishionerId, scheduledDate])
  @@index([isActive, isCompleted, scheduledDate])
  @@index([templateId, originalDate])
}

// ========================================
// お布施金額種別マスタ（OfferingType）
// ========================================
model OfferingType {
  id                    String    @id @default(uuid())

  // 基本情報
  name                  String    // 種別名（例：「法事」「月参り」「葬儀」）

  // 表示順
  displayOrder          Int       @default(0)

  // 有効/無効
  isActive              Boolean   @default(true)

  memo                  String?

  // リレーション
  offerings             Offering[]

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String
  deletedAt             DateTime?
  deletedBy             String?
  
  @@map("offering_types")
}

// ========================================
// お布施記録（Offering）
// ========================================
model Offering {
  id                    String    @id @default(uuid())

  // 関連情報
  templeId              String    // 寺院ID（どの寺院でのお布施か）
  parishionerId         String    // 門徒ID
  deceasedId            String?   // 故人ID（法事の場合）

  // お布施情報
  offeringTypeId        String    // お布施金額種別ID
  amount                Int?      // 金額（NULLなら未受領）
  offeringDate          DateTime  // お布施日（予定日）

  // お布施ステータス
  isCollected           Boolean   @default(false) // 受領済みフラグ
  collectedAt           DateTime? // 実際のお布施日時

  // 会計年度（締め管理用）
  fiscalYear            Int       // 会計年度

  // メモ・備考
  memo                  String?

  // リレーション
  temple                Temple       @relation(fields: [templeId], references: [id])
  parishioner           Parishioner  @relation(fields: [parishionerId], references: [id])
  deceased              Deceased?    @relation(fields: [deceasedId], references: [id])
  offeringType          OfferingType @relation(fields: [offeringTypeId], references: [id])
  schedule              Schedule?    // Schedule側のofferingIdで1対1紐づけ

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String
  deletedAt             DateTime?
  deletedBy             String?

  @@map("offerings")
  @@index([templeId, fiscalYear, offeringDate])
  @@index([parishionerId, offeringDate])
  @@index([isCollected, offeringDate])
}

// ========================================
// 年度締め（FiscalYearClosing）
// ========================================
model FiscalYearClosing {
  id                    String    @id @default(uuid())

  templeId              String    // 寺院ID
  fiscalYear            Int       // 会計年度（例：2025）

  // 締め状態
  isClosed              Boolean   @default(false) // 締め済みかどうか
  closedAt              DateTime? // 締め日時
  closedBy              String?   // 締め実行者

  // 一時解除（閲覧用）: フロントのsessionStorageで管理。締め済み年度のデータをタブを閉じるまで閲覧可能にするのみ。編集はAPIで常に拒否。
  // ※ DB側のフラグは使用しない。APIは isClosed のみを参照し、true なら編集系は 403 を返す。

  // 集計情報（参考値）
  totalAmount           Int?      // 年度合計金額
  offeringCount         Int?      // お布施件数

  memo                  String?

  // リレーション
  temple                Temple    @relation(fields: [templeId], references: [id])

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String

  @@unique([templeId, fiscalYear])
  @@map("fiscal_year_closings")
}

// ========================================
// ユーザー（User）
// ========================================
model User {
  id                    String    @id @default(uuid())

  // 認証情報
  email                 String    @unique
  passwordHash          String    // bcryptでハッシュ化

  // 基本情報
  name                  String    // 名前
  nameKana              String    // ふりがな（ひらがな）

  // 役割・権限
  role                  String    // "manager" / "staff" / "viewer"

  // 所属寺院（1ユーザー = 1寺院）
  templeId              String    // 所属寺院ID

  // アカウント状態
  isActive              Boolean   @default(true)
  lastLoginAt           DateTime?

  memo                  String?

  // リレーション
  temple                Temple          @relation(fields: [templeId], references: [id])
  permission            UserPermission?
  passwordResetTokens   PasswordResetToken[]

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String
  deletedAt             DateTime?
  deletedBy             String?

  @@map("users")
  @@index([email])
  @@index([templeId])
}

// ========================================
// ユーザー権限（UserPermission）
// ユーザーに適用されるカスタム権限
// ========================================
model UserPermission {
  id                    String    @id @default(uuid())
  userId                String

  // 各機能の権限
  canViewParishioner    Boolean   @default(true)
  canEditParishioner    Boolean   @default(false)
  
  canViewDeceased       Boolean   @default(true)
  canEditDeceased       Boolean   @default(false)
  
  canViewSchedule       Boolean   @default(true)
  canEditSchedule       Boolean   @default(false)
  canCompleteSchedule   Boolean   @default(false)
  
  canViewOffering       Boolean   @default(true)
  canEditOffering       Boolean   @default(false)
  canExportOffering     Boolean   @default(false)
  
  canCloseFiscalYear    Boolean   @default(false)
  canUnlockFiscalYear   Boolean   @default(false)
  
  canManageTemple       Boolean   @default(false)
  canManageOfferingType Boolean   @default(false)
  
  canViewUser           Boolean   @default(false)
  canEditUser           Boolean   @default(false)
  canDeleteUser         Boolean   @default(false)

  // リレーション
  user                  User      @relation(fields: [userId], references: [id])

  // 共通カラム
  createdAt             DateTime  @default(now())
  createdBy             String
  updatedAt             DateTime  @updatedAt
  updatedBy             String

  @@unique([userId])
  @@map("user_permissions")
}

// ========================================
// パスワードリセットトークン（PasswordResetToken）
// ========================================
model PasswordResetToken {
  id                    String    @id @default(uuid())
  userId                String
  token                 String    @unique  // ランダムトークン
  expiresAt             DateTime  // 有効期限（1時間後）
  isUsed                Boolean   @default(false)

  // リレーション
  user                  User      @relation(fields: [userId], references: [id])

  createdAt             DateTime  @default(now())

  @@map("password_reset_tokens")
  @@index([token])
  @@index([userId])
}
```

### 3.3 データベースインデックス戦略

**パフォーマンス最適化のための重要なインデックス**：

1. **Schedule（スケジュール）**
   - `(templeId, scheduledDate)`: 寺院別・日付順の検索
   - `(parishionerId, scheduledDate)`: 門徒別のスケジュール一覧
   - `(isActive, isCompleted, scheduledDate)`: 未完了スケジュールの抽出

2. **Offering（お布施）**
   - `(templeId, fiscalYear, offeringDate)`: 年度別集計
   - `(parishionerId, offeringDate)`: 門徒別お布施履歴
   - `(isCollected, offeringDate)`: 未受領リスト

3. **Parishioner（門徒）**
   - `(templeId)`: 寺院別の門徒一覧
   - `(familyNameKana)`: 五十音順ソート・検索

### 3.4 データ整合性ルール

1. **論理削除**: 全テーブルで `deletedAt DateTime?` による論理削除
   - `deletedAt = null` → 有効レコード
   - `deletedAt = 日時` → 削除済みレコード（一覧に表示されない）
   - Prismaの `$extends` でグローバルフィルタを設定し、全クエリに `deletedAt: null` を自動適用する
   - 削除済みレコードを意図的に取得したい場合のみ明示的にフィルタを外す

1a. **無効化と論理削除の区別**: `isActive` フラグと `deletedAt` は異なる概念
   - **無効化** (`isActive = false`): レコードは一覧に表示され続けるが「無効」状態として区別。再有効化が可能
   - **論理削除** (`deletedAt` セット): レコードは `$extends` により一覧から完全に除外される。管理画面上では復元不可
   - 無効化時に `deletedAt` をセットしてはならない（セットすると一覧から消えて再有効化できなくなる）
   - 現在 `isActive` を持つモデル: `OfferingType`, `User`

2. **作成者・更新者の記録**: 全操作で `createdBy` / `updatedBy` を記録
   - ログイン操作の場合: ログインユーザーの `id`（UUID文字列）を保存
   - Vercel Cron等の自動処理の場合: 固定文字列 `"system"` を保存

3. **タイムゾーン**: 全ての日時はJSTで統一する
   - `scheduledDate` のデフォルト時刻は `00:00:00 JST`
   - 会計年度の判定は `scheduledDate`（JST）の日付を使用する（お布施登録日時ではない）

4. **年度締め後の編集制限**: `FiscalYearClosing.isClosed = true` の場合、該当年度の `Offering` は編集・削除不可（一時解除は閲覧のみ可能で、APIでは編集を許可しない）

5. **スケジュール完了時のお布施記録必須**: `Schedule.isCompleted = true` にする際は、必ず `Offering` を作成

6. **共有門徒のアクセス制御**:
   - `isShared = false`: 所属寺院のユーザーのみ閲覧・編集可能
   - `isShared = true`: 全寺院のユーザーが閲覧・編集可能

7. **スケジュール再生成時の過去データ保護**: 再生成対象期間より前の未完了スケジュールは削除せず残す

8. **削除時の紐づきデータ保護**: 依存データが存在する場合は削除（論理削除）を拒否する
   - 寺院: 有効なユーザーまたは門徒が紐づいている場合は削除不可
   - 門徒: 未完了のスケジュールまたは未受領の記録がある場合は削除不可
   - ユーザー: 同一寺院の最後の管理者は削除不可
   - お布施種別: 未受領の記録がある場合は無効化不可

9. **楽観的ロック（Optimistic Locking）**: 全更新エンドポイント（PATCH）で `updatedAt` ベースの競合検出を実施
   - クライアントはデータ取得時の `updatedAt` を保持し、更新リクエストのボディに含める
   - サーバーは DB の `updatedAt` とクライアント送信値を比較し、不一致なら `409 Conflict`（メッセージ: 「他のユーザーがデータを更新しました。最新のデータを確認してください。」）を返す
   - `clientUpdatedAt` が未送信の場合はチェックをスキップする（後方互換性）
   - 共通ユーティリティ: `src/lib/optimistic-lock.ts`（`assertNotStale` 関数）

10. **ページネーション**: 一覧画面は100件ずつのオフセット方式

9. **CSVエクスポートの文字コード**: UTF-8 BOM付き（メモ帳・Excelどちらでも文字化けしない）

---

## 4. 機能要件

### 4.1 認証・初期セットアップ

#### 4.1.1 初回セットアップ
**トリガー**: アプリ初回アクセス時、DBにユーザーが0件の場合

**画面フロー**:
1. セットアップコード入力（環境変数 `SETUP_CODE` と照合）
2. 最初の管理者アカウント情報入力
   - メールアドレス
   - パスワード
   - 名前
   - ふりがな
3. 最初の寺院情報入力
   - 寺院名
   - 寺院名ふりがな
   - 種別（寺院 / 個人事業）
   - 会計年度開始月（必須）
   - 住所等
4. アカウント作成完了 → ログイン画面へ

**セキュリティ**:
- セットアップコードは `.env` で管理
- すでにユーザーが存在する場合は、セットアップ画面を表示せずログイン画面へリダイレクト

#### 4.1.2 ログイン
- メールアドレス + パスワード
- Auth.js によるセッション管理（JWT方式、セッション有効期限: 24時間）
- ログイン成功後、`lastLoginAt` を更新

#### 4.1.3 パスワードリセット
**フロー**:
1. ユーザーがログイン画面の「パスワードをお忘れですか？」をクリック
2. メールアドレスを入力
3. システムがランダムトークンを生成（有効期限1時間）
4. **Resendを使用してリセットリンクをメール送信**
   - 件名：「【寺院管理システム】パスワードリセットのご案内」
   - 本文：リセット用URL（`/reset-password?token=xxx`）を含む
5. ユーザーがメール内のリンクをクリック
6. 新しいパスワードを入力して変更完了

**セキュリティ**:
- メールアドレスが存在しない場合も「メールを送信しました」と表示（情報漏洩防止）
- トークンは1回限り有効（`isUsed = true` で無効化）
- 有効期限は1時間

### 4.2 寺院マスタ管理

#### 4.2.1 寺院一覧
- 管理者のみアクセス可能
- 論理削除されていない寺院を一覧表示
- 寺院名で検索可能

#### 4.2.2 寺院登録
**必須項目**:
- 寺院名
- 寺院名ふりがな（自動変換：カタカナ→ひらがな）
- 種別（寺院 / 個人事業）
- 会計年度開始月（1-12の選択肢）

**任意項目**:
- 郵便番号
- 住所
- 電話番号
- 備考

#### 4.2.3 寺院詳細・編集・削除
**寺院詳細画面**:
- 寺院一覧から寺院名をクリックして遷移
- 基本情報（寺院名・種別・会計年度開始月）、連絡先（郵便番号・住所・電話番号）、作成日時・更新日時・備考を表示
- 住所が入力されている場合はGoogleマップリンクを表示
- 右上に「編集」「削除」ボタンを配置

**編集**: 管理者のみ
**削除**: 論理削除のみ（物理削除は不可）
- 削除制約: 有効なユーザーまたは門徒が紐づいている場合は削除不可（先に紐づくデータを削除する必要がある）

### 4.3 門徒管理

#### 4.3.1 門徒一覧
**表示内容**:
- 姓名
- ふりがな
- 住所
- 月忌日（月参りの日）— 月参りが無効の場合のみ「（無効）」を付記
- 住所クリックでGoogleマップを新タブで開く（住所が登録されている場合のみリンク化）

**機能**:
- 五十音順ソート（デフォルト）
- 名前検索（以下の入力すべてに対応）:
  - ひらがな入力 → `familyNameKana` / `givenNameKana` で検索
  - カタカナ入力 → ひらがなに変換してから `familyNameKana` / `givenNameKana` で検索
  - 漢字入力 → `familyName` / `givenName` で検索
  - 実装ライブラリ: `wanakana`（カタカナ→ひらがな変換に使用）
  - DBには `familyNameKana` / `givenNameKana` をひらがなで統一保存
- 月忌日フィルタ: セレクトボックス（1日〜31日）で該当日の門徒のみ表示。クライアントサイドで即時フィルタ
- 月忌日ソート: テーブルヘッダークリックで昇順→降順→解除（五十音順に復帰）のトグル。ソート中は五十音グループ表示を無効化しフラットリスト表示。月忌日なし（null）は常に末尾
- 共有門徒の表示（`isShared = true` の門徒は自寺院以外のものも表示）

**権限**:
- 閲覧: 全ユーザー
- 登録・編集・削除: 管理者・スタッフ

#### 4.3.2 門徒登録
**必須項目**:
- 所属寺院（ログインユーザーの所属寺院が自動設定）
- 姓
- 姓ふりがな（カタカナ入力時、自動的にひらがな変換）
- 住所

**任意項目**:
- 名
- 名ふりがな
- 郵便番号（「住所検索」ボタンで住所を自動入力可能。zipcloud API使用）
- 電話番号
- 継承者名
- 継承者電話番号
- 月忌日（1-31）
- 月参り有効/無効（フォームのデフォルトは **ON**）
- データ共有設定（他の寺院と共有するか：ON/OFF）
- 備考

**Googleマップ連携（登録・編集画面）**:
- 住所が入力されている場合、住所フィールドの下に「Googleマップで開く」ボタンを表示

**バリデーション**:
- 姓は必須
- 月忌日は1-31の範囲
- ふりがなはひらがなのみ
- 郵便番号はハイフンあり（`123-4567`）・なし（`1234567`）の7桁形式のみ許可。入力時にzipcloud APIで存在チェックし、存在しない場合はインラインエラー表示＋フィールドへスクロール。API障害時はチェックをスキップ（登録を妨げない）

**確認ダイアログ**:
- 月参りを無効にして登録・更新しようとした場合、「月参りスケジュールが生成されません。本当によろしいですか？」と確認を表示

#### 4.3.3 門徒詳細・編集
**表示内容**:
- 基本情報（姓名、ふりがな、住所等）
- 継承者情報（継承者名、継承者電話番号）
- 紐づく故人一覧
- 今後のスケジュール一覧（今日〜1年後のアクティブなスケジュールを最大10件表示。キャンセル済みは除く。「スケジュール一覧を見る」リンクを常時表示し、クリックすると当該門徒で絞り込んだスケジュール一覧へ遷移）
- お布施履歴

**Googleマップ連携（門徒の住所）**:
門徒詳細画面から門徒の住所をGoogleマップで確認可能:
- 住所が入力されている → その住所でGoogleマップを開く
- 住所が空欄 → 「住所未入力のためマップ表示不可」通知

**編集**:
- 全項目編集可能
- 月忌日の変更は以下の選択肢を提示:
  - 今回のみ変更（単発）
  - 指定日以降すべて変更（恒久的）

#### 4.3.4 門徒削除
- 論理削除のみ
- 紐づく故人、スケジュール、お布施記録も連鎖して論理削除はしない（独立して存在）
- 削除制約: 未完了のスケジュールまたは未受領のお布施記録がある場合は削除不可（先に完了・キャンセルまたはお布施処理を行う必要がある）

### 4.4 故人管理

#### 4.4.1 故人一覧
**表示方法**:
- 門徒詳細画面内に「故人」セクションとして表示
- または、故人専用の一覧画面

**表示内容**:
- 俗名
- 法名
- 命日
- 享年（生年月日から自動計算）
- 墓の場所（住所または霊園名）

#### 4.4.2 故人登録
**トリガー**: 門徒詳細画面から「故人追加」ボタン

**必須項目**:
- 門徒ID（自動設定）
- 俗名
- 俗名ふりがな（カタカナ→ひらがな自動変換）
- 法名
- 命日
- 性別（男性 / 女性 / その他）

**任意項目**:
- 生年月日（享年計算用）
- 墓の郵便番号（「住所検索」ボタンで墓の住所を自動入力可能。zipcloud API使用）
- 墓の住所
- 霊園名
- 備考

**Googleマップ連携（登録・編集画面）**:
- 墓の住所・霊園名のいずれかが入力されている場合、霊園名フィールドの下に「Googleマップで開く」ボタンを表示
- 両方入力 → 「住所 霊園名」で検索、片方のみ → その値で検索

**法要設定**:
- 七日法要（初七日〜七七日の7項目を個別チェックボックスで選択）
  - 初七日 / 二七日 / 三七日 / 四七日 / 五七日 / 六七日 / 七七日（四十九日）
- 百箇日を実施するか（チェックボックス）
- 年回設定（1周忌 / 3回忌 / 7回忌 / 13回忌 / 17回忌 / 23回忌 / 27回忌 / 33回忌 / 50回忌）
  - 各年回ごとにチェックボックスで選択

**スケジュール自動生成**:
故人登録完了時に以下を自動生成:

1. **七日法要**（各チェックボックスがONのもののみ生成）
   - 数え日計算（命日を1日目と数える）= 命日に加算日数を足す
   - 初七日（初七）  → 命日 + **6日**
   - 二七日（二七）  → 命日 + **13日**
   - 三七日（三七）  → 命日 + **20日**
   - 四七日（四七）  → 命日 + **27日**
   - 五七日（五七）  → 命日 + **34日**（四十九日の前の35日目）
   - 六七日（六七）  → 命日 + **41日**
   - 七七日（七七）  → 命日 + **48日**（四十九日）
   - `scheduledDate` の時刻は `00:00:00 JST`

2. **百箇日**（チェックONの場合）
   - 命日 + **99日**（命日を1日目と数える）
   - ラベル: 「百箇日」
   - `scheduledDate` の時刻は `00:00:00 JST`

3. **年回法要**（チェックONの年回）
   - 計算ルール: **命日の年 + 加算年数** の同月同日
   - 1周忌  → 命日 + **1年**（特別ルール。基本式の例外）
   - 3回忌  → 命日 + **2年**（3 − 1 = 2）
   - 7回忌  → 命日 + **6年**（7 − 1 = 6）
   - 13回忌 → 命日 + **12年**（13 − 1 = 12）
   - 17回忌 → 命日 + **16年**（17 − 1 = 16）
   - 23回忌 → 命日 + **22年**（23 − 1 = 22）
   - 27回忌 → 命日 + **26年**（27 − 1 = 26）
   - 33回忌 → 命日 + **32年**（33 − 1 = 32）
   - 50回忌 → 命日 + **49年**（50 − 1 = 49）
   - ラベル: 「1周忌」「3回忌」「7回忌」...
   - `scheduledDate` の時刻は `00:00:00 JST`

**生成期間**: 50回忌まで（年回は事前生成、月参りは仮想化のため生成不要）

#### 4.4.3 故人編集
**編集可能項目**:
- 基本情報（俗名、法名、命日等）
- 墓の情報（墓の住所、霊園名等）
- 法要設定（初七日、百箇日、年回設定）

**Googleマップ連携（故人詳細・編集・登録画面）**:
墓の場所をGoogleマップで確認可能:
1. 墓の住所・霊園名の両方が入力 → 「住所 霊園名」で検索
2. 墓の住所のみ入力 → その住所で検索
3. 霊園名のみ入力 → 霊園名で検索
4. 両方とも空欄 → ボタン非表示

**年回設定変更時の動作**:
- 「指定日以降のスケジュールを再生成しますか？」確認
- 再生成する場合:
  1. 指定日以降の該当スケジュールを論理削除
  2. 新しい設定で再生成
- 過去に実施済み（`isCompleted = true`）のスケジュールは削除しない

#### 4.4.4 故人削除
- 論理削除のみ
- 紐づくスケジュールテンプレート・未完了スケジュールは **連鎖して論理削除**する
- 完了済みスケジュール・お布施記録は削除しない（履歴として保持）
- 実装: `deceased.repository.ts` 内でトランザクションを使用し、`Deceased`・`ScheduleTemplate`・未完了`Schedule` を同時に論理削除する

### 4.5 スケジュール管理

#### 4.5.1 スケジュール一覧（ダッシュボード）
**初期表示**:
- **リスト形式**（デフォルト）
- 表示期間のデフォルト: 今日〜来月末
- 門徒詳細画面の「スケジュール一覧を見る」から遷移した場合: 対象門徒を事前選択し、表示期間を今日〜10年後年末に設定
- 1件ごとに以下を表示:
  - 日付（予定時刻が設定済みの場合は時刻も併記）
  - 門徒名
  - 種別ラベル（「月忌」「初七」「3回忌」等）
  - 完了ステータス
  - キャンセルフラグ

**切り替え**:
- トグルボタンで「カレンダー表示」に切り替え可能

**カレンダー表示**:
- React Big Calendar を使用（2.1 で採用）
- 月表示、週表示、日表示
- 予定をクリックして詳細表示
- カレンダーのナビゲーション操作に連動して表示期間（from/to）も当月に自動更新

**フィルタ**:
- **期間指定**（開始日・終了日の日付入力。リスト表示時のみ表示。カレンダー表示時はカレンダー内蔵ナビを使用）
- **門徒絞り込み**（セレクトボックス）
- スケジュール種別（月参り / 年回 / 七日法要 / その他）
- 完了/未完了
- キャンセル済み除外

> ⚠️ **全件取得防止**: 月参りは仮想化（テンプレートから動的計算）だが、年回等のDBスケジュールも多数存在するため、一覧・検索APIでは **必ず期間（例: 表示月・前後1ヶ月）または門徒IDで絞り込む**こと。条件なしの全件取得は禁止。`schedule.repository.ts` では `where` 句の必須化を実装すること。

#### 4.5.2 スケジュール詳細
**表示内容**:
- 門徒情報（名前、住所）
- 故人情報（法名、命日、墓の場所へのGoogleマップリンク）※該当する場合
- 予定日
- 予定時刻（設定済みの場合のみ。未設定なら「未設定」と表示）
- 種別ラベル
- 完了ステータス
- 紐づくお布施記録（ある場合）
- 備考

**アクション**:
- 予定日変更（1回のみ / 指定日以降すべて）
- 予定時刻の設定・変更・クリア（`<input type="time">` で HH:mm を入力。クリアすると null に戻る）
- キャンセル（`isActive = false`）
- 完了（→ お布施記録作成画面へ）

#### 4.5.3 スケジュール完了（お布施記録作成）
**トリガー**: スケジュール詳細画面で「完了」ボタンクリック

**フロー**:
1. モーダルまたは画面遷移でお布施記録入力画面を表示
2. 以下を入力:
   - お布施金額種別（月参り / 法事 / 葬儀等、スケジュール種別から自動推定）
   - 金額（数値入力）
   - 受領済みチェックボックス
     - ON: 金額入力必須、`isCollected = true`, `collectedAt = 現在時刻`
     - OFF: 金額はNULL、`isCollected = false`（未受領）
   - 備考
3. 「登録」ボタンクリック
4. 以下の処理を実行（トランザクション）:
   - 会計年度を計算（**スケジュールの `scheduledDate`（JST）の日付** と寺院の `fiscalYearStartMonth` を使用）
     - 例: `fiscalYearStartMonth = 4`（4月始まり）の場合、`scheduledDate` が4月以降なら当年度、3月以前なら前年度
   - 該当年度が締まっていないか確認
   - スケジュールを完了（`isCompleted = true`, `completedAt = 現在時刻`）
   - お布施記録を作成
   - スケジュールにお布施記録IDを紐づけ

**バリデーション**:
- 受領済みONの場合、金額は必須
- 該当年度が締まっている場合はエラー

#### 4.5.4 スケジュールの個別修正
**1回のみの変更**:
- スケジュール実体（`Schedule`）の `scheduledDate` を変更
- `isModified = true` にする
- テンプレートは変更しない

**指定日以降すべての変更**（例：月参り 20日→25日）:
1. 既存テンプレートの `effectiveUntil` を変更日の前日に設定
2. 新しいテンプレートを作成（`effectiveFrom` = 変更日、`repeatDay = 25`）
3. 変更日以降のスケジュールを削除
4. 新しいテンプレートから再生成

#### 4.5.5 月参り（月忌）スケジュールの詳細仕様

**月参りの仮想化（ルール＋例外パターン）**:
月参りスケジュールは `ScheduleTemplate` のルール（`repeatDay`, `effectiveFrom`, `effectiveUntil`）から動的に計算される。DBには完了済み・例外（キャンセル/日程変更）のみ保存する。年回・七日法要・百箇日は従来通りDB保存。

- **仮想スケジュールID**: `virtual-{templateId}-{yyyy}-{mm}` 形式（DBには存在しない）
- **例外タイプ**: `RESCHEDULED`（日程変更）、`CANCELLED`（キャンセル）
- **実体化**: 仮想スケジュールの完了時にDB上の実レコードを作成してから完了処理を実行

**月忌日の決定ロジック**:
門徒の月忌日は、紐づく故人の命日に基づいて自動的に決定される。

1. **故人が1名の場合**:
   - 故人の命日の「日」が月忌日となる（例：命日が3月15日 → 月忌日は毎月15日）
   - 門徒テーブルの `monthlyMemorialDay` が自動設定される
   - `monthlyVisitEnabled` の扱い:
     - 既に `true` の場合: そのまま維持
     - `false` の場合: 確認ポップアップを表示：
       - 「現在この門徒の月参りは無効になっています。月参りを有効に変更しますか？」
       - [キャンセル] [無効のまま登録] [有効にして登録]
       - **有効にして登録**: `monthlyVisitEnabled = true` に変更し、`ScheduleTemplate` を作成
       - **無効のまま登録**: `monthlyVisitEnabled = false` のまま、月忌日のみ設定（`ScheduleTemplate` は作成しない）
       - **キャンセル**: フォームに戻る（登録しない）
   - `ScheduleTemplate` を1件作成（`repeatDay` = 命日の日、`effectiveFrom` = 命日の月）※月参り有効時のみ

2. **故人が2名以上登録される場合**:
   - **月参りが有効（`monthlyVisitEnabled = true`）の場合**:
     - 月忌日が新しい故人の命日と異なる場合、確認ポップアップを表示：
       - 「現在の月参り日は毎月○日です。新しい故人の命日（○日）に変更しますか？」
       - [キャンセル] [変更しない（○日のまま）] [○日に変更する]
   - **月参りが無効（`monthlyVisitEnabled = false`）の場合**:
     - まず月参り有効化の確認ポップアップを表示（1名の場合と同じ）
     - 月忌日が新しい故人の命日と異なる場合、続けて月忌日変更の確認ポップアップを表示
   - **月忌日変更で「はい」**の場合: `monthlyMemorialDay` を新しい故人の命日に変更し、旧テンプレートの `effectiveUntil` を設定 + 新テンプレート作成
   - **月忌日変更で「いいえ」**の場合: 既存の月忌日を維持
   - どちらの場合でも故人の登録は完了する

3. **門徒編集画面からの変更**:
   - 門徒編集画面に「月参り日」の項目を表示し、編集可能とする
   - 月忌日変更時に「運用適用日」を指定可能（例：「2025年5月1日以降に適用」）
   - 旧テンプレートの `effectiveUntil` を適用日の前日に設定
   - 新テンプレートを作成（`repeatDay` = 新しい日、`effectiveFrom` = 適用日）
   - **月参り有効化（OFF→ON）時の開始日指定**:
     - 月参り有効をOFFからONに切り替えて更新すると、開始日指定ダイアログを表示
     - 「月参りの有効化 — 月参りを有効にします。スケジュールの開始日を指定してください。」
     - 開始日のデフォルトは今日。日付入力で変更可能
     - [キャンセル] [有効にして更新]
     - **有効にして更新**: 指定日を `effectiveFrom` とした `ScheduleTemplate` を新規作成。指定日以降のみ仮想スケジュールが生成される
     - **キャンセル**: ダイアログを閉じ、フォームに戻る（更新しない）
   - **月参り無効化（ON→OFF）時の終了日指定**:
     - 月参り有効をONからOFFに切り替えて更新すると、終了日指定ダイアログを表示
     - 「月参りの無効化 — 月参りを無効にします。スケジュールの終了日を指定してください。指定日以降のスケジュールが生成されなくなります。」
     - 終了日のデフォルトは今日。日付入力で変更可能
     - [キャンセル] [無効にして更新]
     - **無効にして更新**: 既存テンプレートの `effectiveUntil` を指定日に設定。指定日より前のスケジュールは維持される
     - **キャンセル**: ダイアログを閉じ、フォームに戻る（更新しない）

**生成タイミング**: 故人登録時（テンプレート作成のみ。実スケジュールは仮想計算で表示時に生成）

**Scheduleレコードの紐づけ**:
- 月参りスケジュールは **門徒のみに紐づける**（`parishionerId` に値、`deceasedId = null`）
- 理由: 月参りは「門徒宅への訪問」であり、特定の故人に紐づくものではないため
- 年回法要・七日法要・百箇日は故人に紐づく（`deceasedId` に値あり）

**仮想スケジュール計算ロジック**:
- `ScheduleTemplate` の `repeatDay`, `effectiveFrom`, `effectiveUntil` から日付範囲内の月参り予定を動的計算
- 例: `repeatDay = 15`, `effectiveFrom = 2020-03-15` の場合、2020年3月〜無期限（または `effectiveUntil` まで）の毎月15日
- DB上の実レコード（完了済み・例外）とマージして最終結果を返す
- `scheduledDate` のデフォルト時刻は `00:00:00 JST`

**例外管理**:
- **日程変更**: 仮想スケジュールの編集時に `exceptionType = 'RESCHEDULED'` の実レコードを作成（`originalDate` に元の仮想日付を保存）
- **キャンセル**: 仮想スケジュールのキャンセル時に `exceptionType = 'CANCELLED'` の実レコードを作成
- **完了**: 仮想スケジュールの完了時にまず実レコードとして実体化し、その後お布施記録と紐づけ

**手動変更時のテンプレート操作**（門徒詳細画面から月忌日を変更した場合）:
- UIで「運用開始日」（任意の日付）を入力させる
- 旧テンプレートの `effectiveUntil` を運用開始日の前日に設定
- 新テンプレートを作成（`repeatDay` = 新しい月忌日、`effectiveFrom` = 運用開始日）

**特殊ケース**:
- 2月30日など存在しない日の場合 → その月の最終日（2月28日 or 29日）

**初七日等との重複表示**:
- 同じ日に「月忌」と「初七」が重なる場合、両方とも別々のスケジュールとして表示
- カレンダー上では、同日に複数の予定として表示

### 4.6 お布施管理

#### 4.6.1 お布施金額種別マスタ
**初期データ**:
- 月参り（月忌）
- 法事（年回法要）
- 初七日〜四十九日
- 百箇日
- 葬儀
- お盆
- お彼岸
- 寄付
- その他

**初期データ投入方法**:
- `prisma/seed.ts` にて上記データを定義し、マイグレーション後に自動投入する
- 投入タイミング: 初回デプロイ時に `npx prisma db seed` を実行
- 重複チェック: `upsert` を使用し、既存データを上書きしない安全設計にする

**管理機能**:
- 管理者のみ編集可能
- 種別の追加・編集・無効化・削除
- 表示順の変更
- **無効化**: `isActive = false` にする。一覧には「無効」状態で表示され続け、再有効化が可能。無効化制約: 未受領のお布施記録がある場合は無効化不可
- **削除**: 論理削除（`deletedAt` セット）。一覧から完全に除外される。削除制約: 過去のお布施記録が1件でもある場合は削除不可（税務・会計上の参照保持のため、無効化を案内する）
- 削除ボタンは編集フォーム内に配置。無効化/有効化ボタンは一覧テーブルの操作列に配置

#### 4.6.2 お布施記録一覧
**表示内容**:
- 日付
- 門徒名
- 種別
- 金額
- 受領済み/未受領
- 寺院

**フィルタ**:
- 期間指定（日付範囲）
- 寺院選択
- 種別選択
- 受領済み/未受領
- 会計年度

**ソート**:
- 日付順（昇順/降順）
- 金額順

#### 4.6.3 お布施記録の手動登録
**用途**: スケジュールに紐づかないお布施（寄付など）

**入力項目**:
- 寺院（ログインユーザーの所属寺院が自動設定）
- 門徒
- お布施金額種別
- 金額
- お布施日
- 受領済みフラグ
- 備考

#### 4.6.4 お布施記録の編集・削除
**編集**:
- 該当年度が締まっていない場合のみ編集可能
- 締まっている場合は「年度締め解除」が必要

**削除**:
- 論理削除のみ
- 該当年度が締まっていない場合のみ

#### 4.6.5 お布施集計
**集計軸**:
- 期間別（月別、年度別）
- 寺院別
- 種別別
- 門徒別

**表示内容**:
- 合計金額
- 件数
- 平均金額

**エクスポート**:
- CSV形式でダウンロード
- 管理者・スタッフのみ

### 4.7 年度締め機能

#### 4.7.1 年度締め実行
**権限**: 管理者のみ

**画面**:
- 寺院選択
- 会計年度選択（例：2025年度）
- 集計情報表示（合計金額、件数）
- 「この年度を締める」ボタン

**実行時の処理**:
1. 該当年度のお布施記録を集計
2. `FiscalYearClosing` レコードを作成（または更新）
   - `isClosed = true`
   - `closedAt = 現在時刻`
   - `closedBy = ログインユーザーID`
   - `totalAmount` = 集計金額
   - `offeringCount` = 件数
3. 完了メッセージ表示

**締め後の制限**:
- 該当年度のお布施記録は閲覧のみ（編集・削除不可）
- スケジュール完了時、該当年度の場合はエラー

#### 4.7.2 年度締め解除（一時解除・閲覧用）
**権限**: 管理者のみ

**用途**: 締め済み年度のお布施データを閲覧・確認するため。**編集は行わない**（誤入力の修正などは別途、正式な手続きを検討する想定）。

**方針（B案）**: 一時解除は **フロントの表示制御のみ**。APIは `isClosed = true` の年度については編集系を常に拒否する。これにより「締め済みデータはサーバー側で絶対に編集不可」を保証し、セキュリティを確保する。

**実装方式**: sessionStorage（タブ単位のストレージ）を使用。タブを閉じると即座に解除状態が消える。

**フロー**:
1. 年度締め一覧画面で「一時解除（閲覧用）」ボタンクリック
2. 確認ダイアログ表示「このタブを閉じるまで、締め済み年度のデータを閲覧できます。編集はできません。よろしいですか？」
3. OKで解除実行
   - `sessionStorage` にキー `fiscalYearUnlocked_{templeId}_{fiscalYear}` を保存
4. 閲覧可能状態（タブを閉じるまで有効）。編集ボタンは表示しない、または押下時に「締め済み年度のため編集できません」と表示
5. タブを閉じると `sessionStorage` が自動的にクリアされ、再ロック

**UI表示**:
- 解除中は「閲覧解除中（このタブを閉じると再ロックされます。編集はできません）」と表示
- 再解除は何度でも可能

**API側チェック**:
- 編集系APIは `FiscalYearClosing.isClosed` を確認し、`true` の場合は常に `403 Forbidden` を返す（一時解除状態はAPIに送信しない）
- 参照系APIは `isClosed = true` でも許可（締め済み年度のデータ閲覧を可能にする）

#### 4.7.3 年度締め一覧
**表示内容**:
- 寺院名
- 会計年度
- 締めステータス（締め済み / 未締め / 閲覧解除中）
- 合計金額
- 件数
- 締め日時
- 締め実行者

**アクション**:
- 締め実行（未締めの年度）
- 一時解除（閲覧用）（締め済みの年度）

### 4.8 法要案内ハガキ印刷

#### 4.8.1 対象スケジュールの選択
**画面**:
- スケジュール一覧から「ハガキ印刷」ボタンをクリック
- 年回法要のスケジュールのみフィルタ表示
- チェックボックスで複数選択可能

#### 4.8.2 印刷プレビュー
**テンプレート**:
- デフォルトテンプレート（1種類）
- 将来的に複数パターン対応可能な設計

**ハガキ内容**:
- 通信面・宛名面ともに **縦書き**（`writing-mode: vertical-rl`）で表示
- 日付・年回は漢数字で表示（例: 二〇二六年三月十五日、三回忌）。予定時刻（`scheduledTime`）が設定済みの場合は日時として表示（例: 二〇二六年三月十五日　十四時三十分）
- 宛名面:
  - 郵便番号（`Parishioner.postalCode`）— 右上に横書き・日本郵便ハガキ規格準拠の位置に7桁個別配置（未入力時は非表示）
  - 門徒の住所（`Parishioner.address`）— 縦書き右側（14pt）
  - 門徒名（`Parishioner.familyName` + `Parishioner.givenName`）＋「様」— 縦書き左右中央（24pt太字、letter-spacing: 0.7em）
  - 差出人は記載しない（寺院情報は通信面に含まれるため省略）
- 通信面（全体縦書き・浄土真宗の年忌法要案内文に準拠）:
  - タイトル「年忌法要のご案内」
  - 案内文（拝啓〜）→「記」→法名・法要・日時→寺院名・電話番号の順に右から左へ配置
  - 電話番号は `text-orientation: upright` で縦向き表示

**実装方法**:
- **HTML/CSS + ブラウザ印刷**を採用
  - OSのフォントをそのまま使用するため日本語・旧字体・梵字等の特殊文字も確実に表示可能
  - CSSの `@media print` と `@page` でハガキサイズ（100mm × 148mm）を正確に指定
  - 余計なライブラリ不要でシンプル・確実
  - 住所内の1〜2桁数字は `text-combine-upright: all` で横並び表示

#### 4.8.3 印刷実行
- ブラウザの印刷ダイアログを開く（`window.print()`）
- 用紙サイズをハガキ（100mm × 148mm）に設定するよう案内テキストを表示

### 4.9 データインポート・エクスポート

#### 4.9.1 データエクスポート（バックアップ）
**実行方法**:
- 自動: Vercel Cron Jobs（毎月1日 朝6:00 JST）
- 手動: 管理画面から「バックアップ実行」ボタン

**エクスポート内容**:
- 全テーブルのデータをCSV形式で出力
- ファイル名: `{テーブル名}_{日付}.csv`（例：`parishioners_20250214.csv`）

**圧縮**:
- 全CSVファイルをZIP圧縮（パスワードなし）
- ファイル名: `backup_{日付}.zip`
- ※メール送信自体がTLS暗号化されるため通信上のセキュリティは確保される

**送信**:
- Resendを使用して管理者（roleが"manager"の全ユーザー）のメールアドレスに添付送信
- 件名: 「【寺院管理システム】月次バックアップ（2025年2月1日）」
- 本文: 「今月分のバックアップデータを添付します。」

**保存**:
- サーバー上にも一定期間保存（例：過去30日分）

#### 4.9.2 データインポート（復元）
**画面**:
- 管理画面に「データ復元」メニュー
- 管理者のみアクセス可能

**フロー**:
1. バックアップZIPファイルをアップロード
2. 解凍・検証
3. 復元対象テーブルを選択（全テーブル or 個別選択）
4. 「復元実行」ボタンクリック
5. 確認ダイアログ「既存データは上書きされます。よろしいですか？」
6. 復元実行
7. 完了メッセージ

**注意事項**:
- 復元前に現在のデータをバックアップすることを推奨
- 論理削除されたデータも復元される

### 4.10 ユーザー・権限管理

#### 4.10.1 ユーザー一覧
**権限**: 管理者のみ

**表示内容**:
- 名前（ふりがな付き）
- 役割（管理者 / スタッフ / 閲覧者）
- 所属寺院
- アカウント状態（有効 / 無効）
- 最終ログイン日時

**機能**:
- ユーザー名検索（name / nameKana の部分一致）

**並び順**: ふりがな（nameKana）の昇順

**表示範囲**: 全寺院のユーザーを表示（所属寺院によるフィルタリングなし）

**アクション**:
- ユーザー詳細表示
- ユーザー編集（管理者のみ）
- ユーザー削除（管理者のみ、論理削除）

#### 4.10.2 ユーザー登録
**権限**: 管理者のみ

**入力項目**:
- メールアドレス（必須、ユニーク）
- 初期パスワード（必須）
- 名前（必須）
- ふりがな（必須、カタカナ→ひらがな自動変換）
- 役割（管理者 / スタッフ / 閲覧者）
- 所属寺院（1つ選択）
- 備考

**処理**:
1. バリデーション
2. パスワードをbcryptでハッシュ化
3. ユーザーレコード作成
4. 権限レコード作成（役割に応じたデフォルト権限）

#### 4.10.3 権限設定
**権限**: 管理者のみ

**画面**:
- ユーザー詳細画面内に「権限設定」タブ
- 全ユーザーに対して表示

**設定項目**（チェックボックス）:
- 門徒管理:
  - 閲覧
  - 登録・編集・削除
- 故人管理:
  - 閲覧
  - 登録・編集・削除
- スケジュール管理:
  - 閲覧
  - 登録・編集・削除
  - 完了（お布施記録作成）
- お布施管理:
  - 閲覧
  - 登録・編集・削除
  - エクスポート
- 年度締め:
  - 年度締め実行
  - 年度締め解除
- マスタ管理:
  - 寺院マスタ
  - お布施種別マスタ
- ユーザー管理:
  - ユーザー一覧閲覧
  - ユーザー登録・編集
  - ユーザー削除

**デフォルト権限**（役割ごと）:
- **管理者**: 全権限
- **スタッフ**: マスタ管理・ユーザー管理以外すべて
- **閲覧者**: すべて閲覧のみ

**カスタマイズ**:
- 管理者が個別に権限をON/OFFできる
- 保存時に `UserPermission` テーブルを更新

#### 4.10.4 ユーザー編集・削除
**編集**:
- 管理者のみ可能（canEditUsers権限）
- 自分自身の役割は変更不可
- メールアドレスの変更が可能:
  - 重複チェック: 既に使用されているメールアドレスは「このメールアドレスは使用できません」と表示（ユーザー列挙攻撃対策）
  - 本人がメールアドレスを変更した場合: 確認ダイアログ表示後、成功したらsignOutして再ログイン
  - 管理者が他ユーザーのメールアドレスを変更した場合: signOut不要（次回ログイン時に自然更新）

**パスワード変更**:
- 本人のみ変更可能（session.user.id === 対象ユーザーID）
- 設定画面（/settings）に「パスワード変更」カード → 専用ページ（/settings/password）で実施
- 現在のパスワード入力 + 新しいパスワード（8文字以上）+ 確認入力
- 現在のパスワードが一致しない場合は「現在のパスワードが正しくありません」エラー
- 現在のパスワードと同じ新パスワードも許可（エラーにしない）
- 変更成功後はsignOutしてログイン画面へ遷移

**削除**:
- 論理削除のみ
- 自分自身は削除不可
- 同一寺院の最後の管理者は削除不可
- 削除されたユーザーはログイン不可

---

## 5. 画面設計

### 5.1 画面遷移図

```mermaid
flowchart TD
    Start[アプリアクセス] --> CheckUser{ユーザー存在?}
    CheckUser -->|いいえ| Setup[初期セットアップ]
    CheckUser -->|はい| Login[ログイン]
    Setup --> Login
    
    Login --> Dashboard[ダッシュボード]
    
    Dashboard --> ParishionerList[門徒一覧]
    Dashboard --> ScheduleList[スケジュール一覧]
    Dashboard --> OfferingList[お布施記録一覧]
    
    ParishionerList --> ParishionerDetail[門徒詳細]
    ParishionerDetail --> ParishionerEdit[門徒編集]
    ParishionerDetail --> DeceasedAdd[故人追加]
    ParishionerDetail --> DeceasedDetail[故人詳細]
    
    DeceasedDetail --> DeceasedEdit[故人編集]
    
    ScheduleList --> ScheduleDetail[スケジュール詳細]
    ScheduleDetail --> ScheduleEdit[スケジュール編集]
    ScheduleDetail --> OfferingCreate[お布施記録作成]
    
    ScheduleList --> PrintPostcard[ハガキ印刷]
    
    OfferingList --> OfferingDetail[お布施記録詳細]
    OfferingDetail --> OfferingEdit[お布施記録編集]
    OfferingList --> OfferingStats[お布施集計]
    
    Dashboard --> FiscalYear[年度締め管理]
    FiscalYear --> FiscalYearClose[年度締め実行]
    FiscalYear --> FiscalYearUnlock[年度締め解除]
    
    Dashboard --> Settings[設定]
    Settings --> TempleList[寺院一覧]
    Settings --> UserList[ユーザー一覧]
    Settings --> OfferingTypeList[お布施種別一覧]
    Settings --> Backup[バックアップ]
    Settings --> Restore[データ復元]

    UserList --> UserDetail[ユーザー詳細]
    UserDetail --> UserEdit[ユーザー編集]
    UserDetail --> PermissionEdit[権限設定]
```

**設定メニューの表示順**（上から順に）:
1. 寺院管理
2. ユーザー管理
3. お布施種別管理
4. バックアップ
5. データ復元

### 5.1.1 パンくずリスト（共通UI）

全画面（ダッシュボード含む）にパンくずリストを表示する。

- **表示位置**: ページ上部（ヘッダー直下、ページタイトルの上）
- **書式**: `ダッシュボード > 門徒一覧 > 門徒詳細` のように `>` 区切り
- **リンク**: 最後の項目以外はリンク（クリックで遷移可能）。最後の項目は現在地としてプレーンテキスト
- **アクセシビリティ**: `<nav aria-label="パンくずリスト">` + `<ol>` で実装（WAI-ARIA準拠）
- **ラベル管理**: `src/lib/breadcrumb-config.ts` の `ROUTE_LABELS` で一元管理。各画面にはラベルをベタ書きしない

### 5.2 主要画面一覧

#### 5.2.1 初期セットアップ画面
**URL**: `/setup`

**表示条件**: DBにユーザーが0件の場合のみ

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  初期セットアップ
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

セットアップコード: [__________]

【管理者アカウント情報】
メールアドレス:     [__________]
パスワード:         [__________]
パスワード確認:     [__________]
名前:               [__________]
ふりがな:           [__________]

【最初の寺院情報】
寺院名:             [__________]
寺院名ふりがな:     [__________]
種別:               (○) 寺院  ( ) 個人事業
会計年度開始月:     [▼ 1月   ]
郵便番号:           [__________]
住所:               [__________]
電話番号:           [__________]

        [キャンセル]  [セットアップ完了]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.2 ログイン画面
**URL**: `/login`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  寺院管理システム ログイン
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

メールアドレス: [__________]
パスワード:     [__________]

[ ] ログイン状態を保持する

        [ログイン]

パスワードをお忘れですか？
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.3 ダッシュボード（ホーム画面）
**URL**: `/`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[寺院管理システム]  [門徒] [スケジュール] [お布施] [年度締め] [設定]  近藤孝司 さん | [ログアウト]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
※ ヘッダーは bg-blue-700（青色背景・白文字）、sticky（スクロールしても上部に固定表示）

今日・明日のスケジュール  2月14日〜2月15日

（行全体クリックでスケジュール詳細に遷移）
[今日]  山田太郎 3回忌          山田太郎        予定
[今日]  佐藤花子 月忌           佐藤花子        完了
[明日]  鈴木一郎 初七           鈴木一郎        予定
[明日]  田中美咲 月忌           田中美咲        予定

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

【クイックアクセス】（アイコン付きカード形式）
[門徒一覧]  [スケジュール]  [お布施登録]

【統計】（カラー分類カード4枚: blue / pink / emerald / yellow）
門徒数: 150         未受領（直近30日）: 3件
今月のお布施額: ¥60,000（12件）   先月のお布施額: ¥45,000（8件）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.4 門徒一覧画面
**URL**: `/parishioner`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[門徒一覧]                                    [新規登録]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

検索: [________✕]  [検索]
月忌日: [▼すべて]

姓名           住所               月忌日 ▲▼
【あ行】
山田太郎       東京都○○区...     毎月20日
山田花子       東京都△△区...     毎月15日

【さ行】
佐藤一郎       神奈川県...        なし

...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```
※ 門徒名クリック → 門徒詳細画面に遷移。住所クリック → Googleマップを新タブで開く
※ 月忌日セレクトで日付フィルタ。月忌日ヘッダークリックで昇順/降順ソート（ソート中は五十音グループ非表示）

#### 5.2.5 門徒詳細画面
**URL**: `/parishioner/[id]`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[門徒詳細: 山田太郎 様]                      [編集] [削除]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

【基本情報】
姓名:         山田太郎（やまだたろう）
住所:         〒123-4567 東京都○○区○○町1-2-3
              [Googleマップで開く]
電話番号:     03-1234-5678
月忌日:       毎月20日

【継承者情報】
継承者名:     山田次郎
継承者電話番号: 090-1234-5678

【故人】                                    [故人を追加]
・山田一郎（やまだいちろう）  法名: ○○  命日: 2020/03/15  墓: ○○霊園  [詳細] [Googleマップ]
・山田はな（やまだはな）      法名: △△  命日: 2023/05/20  墓: △△墓地  [詳細] [Googleマップ]

【今後のスケジュール】
2025/02/20  月忌         [詳細]
2025/03/15  3回忌        [詳細]
2025/03/20  月忌         [詳細]

【お布施履歴】（直近5件）
2025/01/20  月忌    ¥5,000   [詳細]
2024/12/20  月忌    ¥5,000   [詳細]
...                           [もっと見る]

【備考】
（備考内容）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.6 故人登録画面
**URL**: `/parishioner/[id]/deceased/new`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[故人登録: 山田太郎 様]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

【基本情報】
俗名:         [__________]
俗名ふりがな: [__________]
法名:         [__________]
生年月日:     [____年__月__日]
命日:         [____年__月__日] ※必須
性別:         (○) 男性  ( ) 女性  ( ) その他

【墓の情報】
墓の郵便番号: [__________] [住所検索]
墓の住所:     [__________]
霊園名:       [__________]
              [Googleマップで開く]  ※住所・霊園名のいずれかが入力済みの場合表示

【法要設定】
[x] 初七日   [x] 二七日   [x] 三七日   [x] 四七日
[x] 五七日   [x] 六七日   [x] 七七日（四十九日）

[x] 百箇日

[x] 1周忌   [x] 3回忌   [x] 7回忌   [x] 13回忌
[x] 17回忌  [x] 23回忌  [x] 27回忌  [x] 33回忌
[x] 50回忌

【備考】
[_________________________________]

        [キャンセル]  [登録]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

※登録完了時、選択された法要のスケジュールが自動生成されます。
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.7 スケジュール一覧画面（カレンダー表示）
**URL**: `/schedule`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[スケジュール]                    [リスト表示に切替]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

寺院: [▼すべて]  種別: [▼すべて]  [ ] キャンセル除外

【2025年2月】               [< 前月]  [今月]  [次月 >]

月   火   水   木   金   土   日
                              1    2
3    4    5    6    7    8    9
                    [●●]
                    山田太郎 月忌
                    佐藤花子 3回忌
10   11   12   13   14   15   16
                         [●]
                         鈴木一郎 初七
17   18   19   20   21   22   23
               [●]
               田中美咲 月忌
24   25   26   27   28

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**リスト表示モード**:
```
日付          種別    ラベル（※）  門徒        故人（※）    状態
2025/02/06    月忌    月忌         山田太郎    山田一郎     予定
2025/02/14    七日法要 初七日      佐藤花子    佐藤次郎     予定

※ 日付クリックで詳細画面に遷移。ラベル・故人列はモバイルでは非表示
```

#### 5.2.8 スケジュール詳細・完了画面
**URL**: `/schedule/[id]`

**スケジュール詳細**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[スケジュール詳細]                      [編集] [キャンセル]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

予定日:       2025年2月20日
種別:         月忌
門徒:         山田太郎 様
              東京都○○区○○町1-2-3
              [Googleマップで開く]

状態:         未完了

備考:         （なし）

                        [完了する]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**完了ボタンクリック後のモーダル**:
```
━━━━━━━━━━━━━━━━━━━━━━━━
  お布施記録の登録
━━━━━━━━━━━━━━━━━━━━━━━━

門徒名:   山田太郎 様
予定日:   2025年2月20日
種別:     月参り

[✓] 受領済み
金額:     [     5,000] 円

[ ] 未受領（金額は後日入力）

備考:     [                    ]

        [キャンセル] [登録]
━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.9 お布施記録一覧画面
**URL**: `/offering`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[お布施記録一覧]                            [手動登録] [集計]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

期間: [2025/01/01] 〜 [2025/12/31]
寺院: [▼すべて]  種別: [▼すべて]  [ ] 未受領のみ
                                          [検索] [CSV出力]

日付        門徒名      種別    金額      状態（※）
2025/02/14  山田太郎    月参り  ¥5,000   受領済
2025/02/14  佐藤花子    3回忌   ¥10,000  受領済
2025/02/15  鈴木一郎    初七    未受領   未受領

※ 日付クリックで詳細画面に遷移。状態列はモバイルでは非表示
...

合計: ¥15,000  件数: 3件
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.10 お布施集計画面
**URL**: `/offering/stats`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[お布施集計]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

期間: [2025/01/01] 〜 [2025/12/31]
寺院: [▼すべて]
                                          [集計実行]

【種別別集計】
種別        件数    合計金額    平均金額
月参り      120     ¥600,000    ¥5,000
法事        15      ¥150,000    ¥10,000
葬儀        2       ¥100,000    ¥50,000
寄付        5       ¥50,000     ¥10,000
-------------------------------------------
合計        142     ¥900,000    ¥6,338

                                          [CSV出力]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.11 年度締め管理画面
**URL**: `/fiscal-year`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[年度締め管理]                            （管理者専用）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

寺院: [▼すべて]

年度    状態        合計金額    件数（※）  締め日時（※）
2025    未締め      ¥900,000   142                      [締める]
2024    締め済み    ¥850,000   135         2025/01/15   [一時解除]
2023    締め済み    ¥800,000   128         2024/01/20   [一時解除]

※ 件数・締め日時列はモバイルでは非表示

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**年度締め実行確認ダイアログ**:
```
━━━━━━━━━━━━━━━━━━━━━━━━
  年度締めの確認
━━━━━━━━━━━━━━━━━━━━━━━━

2025年度を締めます。
締めた後は編集できなくなります。

合計金額: ¥900,000
件数:     142件

本当によろしいですか？

        [キャンセル] [締める]
━━━━━━━━━━━━━━━━━━━━━━━━
```

**一時解除（閲覧用）確認ダイアログ**:
```
━━━━━━━━━━━━━━━━━━━━━━━━
  年度締め解除の確認（閲覧用）
━━━━━━━━━━━━━━━━━━━━━━━━

2024年度のデータを、このタブを閉じるまで閲覧できるようにします。
編集はできません。

よろしいですか？

        [キャンセル] [解除する]
━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.12 ユーザー一覧画面
**URL**: `/user`

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[ユーザー一覧]                            [新規登録]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

検索: [________✕]  [検索]

名前        役割      所属寺院    状態    最終ログイン
佐藤花子    管理者    △△寺      有効    2025/02/10
(さとうはなこ)
鈴木一郎    スタッフ  ○○寺      有効    2025/02/13
(すずきいちろう)
山田太郎    管理者    ○○寺      有効    2025/02/14
(やまだたろう)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
※ ふりがな昇順で全寺院のユーザーを表示。名前クリック → ユーザー詳細画面に遷移
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### 5.2.13 ユーザー詳細・権限設定画面
**URL**: `/user/[id]`

**表示ルール（所属寺院）**: 1ユーザー＝1寺院。所属寺院は **1件のみ** 表示する。寺院種別が「個人事業」の場合は「○○寺（個人事業）」のように寺院名の後に括弧で補足して1行で表示する（別項目のように見えないよう注意）。

**画面構成**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[ユーザー詳細: 山田次郎]                 [編集] [削除]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

【基本情報】
名前:         山田次郎（やまだじろう）
メール:       jiro@example.com
役割:         スタッフ
所属寺院:     ○○寺
最終ログイン: 2025年2月13日 15:30

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

【権限設定】                             （管理者専用）

門徒管理:
[✓] 閲覧
[✓] 登録・編集・削除

故人管理:
[✓] 閲覧
[✓] 登録・編集・削除

スケジュール管理:
[✓] 閲覧
[✓] 登録・編集・削除
[✓] 完了（お布施記録作成）

お布施管理:
[✓] 閲覧
[✓] 登録・編集・削除
[✓] エクスポート

年度締め:
[ ] 年度締め実行
[ ] 年度締め解除

マスタ管理:
[ ] 寺院マスタ
[ ] お布施種別マスタ

ユーザー管理:
[ ] ユーザー一覧閲覧
[ ] ユーザー登録・編集
[ ] ユーザー削除

        [キャンセル]  [保存]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### 5.3 レスポンシブデザイン

#### 5.3.1 対応デバイス
- **PC**: 1280px以上
- **タブレット**: 768px〜1279px
- **スマートフォン**: 767px以下

#### 5.3.2 モバイル表示の工夫
- **ナビゲーション**: ハンバーガーメニュー
- **テーブル**: 横スクロール、またはカード形式に変更
- **フォーム**: 入力欄を縦に配置
- **カレンダー**: 週表示または日表示をデフォルトに

#### 5.3.3 戻るリンクの配置規約
- 全画面でh1見出しの **直上** に「← 〇〇に戻る」リンクを配置する（`text-sm text-blue-600`）
- **ダッシュボード**: 戻るリンクなし（最上位画面のため）
- **一覧ページ・設定トップ**: `← ダッシュボードに戻る`（`/` へ遷移）
- **詳細ページ**: `← 〇〇一覧に戻る`（親一覧へ遷移）
- **設定サブページ**: `← 設定に戻る`（`/settings` へ遷移）
- **サブ詳細ページ**（故人詳細など）: `← 〇〇詳細に戻る`（親詳細へ遷移）
- **新規作成ページ**: `← 〇〇一覧に戻る`（親一覧へ遷移）
- **編集ページ**: `← 〇〇詳細に戻る`（親詳細へ遷移）

#### 5.3.4 フィードバックUIの規約
- **エラー通知**（API失敗・バリデーションエラー）: Toast通知（画面右下固定、4秒で自動消去）で表示する。フォーム内のインラインエラー表示は使用しない
- **確認ダイアログ**（ユーザーに判断を求める場合）: モーダルオーバーレイ（画面中央、背景暗転）で表示する。スクロール位置に依存しないため、画面下部で操作中でも確実に認知される
- **成功通知**: Toast通知（緑色）で表示する

---

## 6. 非機能要件

### 6.1 セキュリティ

#### 6.1.1 通信の暗号化
- **HTTPS必須**: すべての通信をHTTPSで暗号化
- デプロイ先（Vercel/Railway）は自動的にHTTPSを提供

#### 6.1.2 認証・パスワード管理
- **パスワードハッシュ化**: bcryptを使用（ソルト付き）
- **セッション管理**: Auth.jsによるセキュアなセッション（JWT方式、絶対タイムアウト24時間）
- **パスワードポリシー**: 最低8文字以上（実装時に詳細決定）
- **アカウントロック（ブルートフォース防御）**:
  - 10回連続でパスワードを間違えると、10分間アカウントをロック（自動解除）
  - ロック中は正しいパスワードでもログイン不可。ロック中のメッセージを明示的に表示
  - ログイン成功時に失敗カウンターをリセット
  - ロック期限切れ後は失敗カウンターを自動リセット（再び10回の猶予が与えられる）
  - パスワードリセット成功時にロック状態をクリア（ロック中でもパスワードリセットは可能）
  - ログインAPIは2段階: `POST /api/auth/login`（ロック判定＋認証）→ 成功時のみ Auth.js signIn

#### 6.1.3 権限管理
- **ロールベースアクセス制御（RBAC）**: 役割ごとに権限を定義
- **カスタム権限**: 管理者が個別にユーザーの権限を調整可能
- **API権限チェック**: 全APIエンドポイントで権限チェックを実施

#### 6.1.4 データベースアクセス制限
- **インターネットからの直接アクセス不可**: Supabase/Railwayのファイアウォール設定
- **アプリケーションからのみアクセス**: 環境変数で管理された接続文字列

#### 6.1.5 バックアップのセキュリティ
- **ZIPはパスワードなし**: Vercelのサーバーレス環境でのパスワード付きZIP生成が困難なため採用しない
- **通信の暗号化で代替**: メール送信はTLS暗号化されるため、通信経路上のセキュリティは確保される
- **アクセス制限で補完**: バックアップ受信は管理者のメールアドレスのみに限定

#### 6.1.6 個人情報の扱い
- **門徒の住所・電話番号**: ハッシュ化不要（平文で保存、権限管理で保護）
- **アクセスログ**: 閲覧ログは記録しない、更新ログのみ記録（`updatedBy`）
- **削除**: 物理削除ではなく論理削除（`deletedAt`）

### 6.2 バックアップ

#### 6.2.1 自動バックアップ
- **頻度**: 毎月1日 朝6:00（JST）
- **方法**: Vercel Cron Jobs（`vercel.json` で設定）
- **内容**: 全テーブルをCSV形式でエクスポート
- **保存先**:
  1. サーバー上（過去30日分）
  2. Resendで管理者のメールアドレスに送信（ZIPをそのまま添付、パスワードなし）

#### 6.2.2 手動バックアップ
- **実行**: 管理画面から「バックアップ実行」ボタン
- **権限**: 管理者・スタッフ

#### 6.2.3 復元機能
- **実行**: 管理画面から「データ復元」
- **権限**: 管理者のみ
- **注意**: 復元前に現在のデータをバックアップすることを推奨

### 6.3 パフォーマンス

#### 6.3.1 データベースパフォーマンス
- **インデックス**: 検索頻度の高いカラムに適切なインデックスを設定
- **クエリ最適化**: N+1問題を避ける（Prismaの `include` を適切に使用）
- **ページネーション**: 一覧画面は100件ずつのオフセット方式

#### 6.3.2 想定データ量
- **門徒数**: 数百件
- **スケジュール**: 月参りは仮想化（DBには完了済み・例外のみ保存）、年回等は数千件
- **お布施記録**: 数千〜数万件
- **PostgreSQLでの処理**: 問題なし

#### 6.3.3 レスポンスタイム目標
- **ページ読み込み**: 3秒以内
- **API応答**: 1秒以内
- **検索**: 2秒以内

### 6.4 可用性・信頼性

#### 6.4.1 稼働時間
- **目標**: 99%以上
- **デプロイ先の信頼性に依存**: Vercel/Railwayは高可用性

#### 6.4.2 エラーハンドリング
- **ユーザーフレンドリーなエラーメッセージ**: 技術的な詳細を隠す
- **エラーログ**: サーバー側でログを記録（Sentry等の導入を検討）

**API のエラーレスポンス形式**（統一すること）:
- エラーレスポンスは JSON で統一する。例: `{ "error": "ユーザー向けメッセージ" }`
- バリデーションエラーは 400 とし、Zod の `issues` を `{ "errors": [...] }` のように整形して返す
- 未認証 401、権限なし 403、Not Found 404 も同じ `error` キーでメッセージを返す

#### 6.4.3 データ整合性
- **トランザクション**: 複数テーブルを跨ぐ操作はトランザクションで保護
- **外部キー制約**: データベースレベルで整合性を保証（Prismaで自動生成）

### 6.5 保守性

#### 6.5.1 コードの可読性
- **TypeScript**: 型安全性を確保
- **レイヤ分離**: Controller / Service / Repository の明確な責務分担
- **コメント**: 複雑なロジックには日本語コメントを記載

#### 6.5.2 テスト
- **単体テスト**: Service層のビジネスロジックを中心にテスト
- **統合テスト**: API Routeのテスト
- **E2Eテスト**: 主要なユーザーフローをテスト（フェーズ2以降）
- **テストを書くタイミング**: フェーズ1〜3ではテストは任意または最小限（動作確認を優先）。フェーズ4で単体・統合・E2E をまとめて整備する。

#### 6.5.3 ドキュメント
- **このPRD**: 仕様の唯一の情報源
- **コード内ドキュメント**: JSDocコメント
- **README**: セットアップ手順、開発方法

#### 6.5.4 ESLint / Prettier
- ESLint と Prettier は Next.js の推奨設定（`next/core-web-vitals` 等）に従う。追加ルールは必要に応じてのみ導入する。

---

## 7. 実装の優先順位

### 7.1 フェーズ1：MVP（最小限の動作）

**目標**: 基本的な門徒・故人管理とログイン機能

**期間**: 2〜3週間

**実装内容**:
1. **開発環境セットアップ**
   - Next.js プロジェクトは **このリポジトリ（ワークスペース）のルート** に作成する。`package.json` はリポジトリルートに置き、2.4 のディレクトリ構成の `src/` はルート直下に作成する。
   - Prisma セットアップ
   - PostgreSQL接続（Supabase or Railway）
   - Auth.jsセットアップ

2. **認証機能**
   - 初期セットアップ画面
   - ログイン・ログアウト
   - セッション管理

3. **寺院マスタ**
   - 寺院一覧・登録・編集

4. **門徒管理**
   - 門徒一覧・検索
   - 門徒登録・編集・削除（論理削除）
   - 門徒詳細表示

5. **故人管理**
   - 故人登録・編集・削除（論理削除）
   - 故人詳細表示
   - 年回設定

6. **基本的なUI**
   - ダッシュボード（仮）
   - レスポンシブ対応（基本レベル）

**成果物**:
- ログインして門徒・故人を管理できる状態

---

### 7.2 フェーズ2：コア機能（スケジュール・お布施）

**目標**: スケジュール自動生成とお布施管理

**期間**: 3〜4週間

**実装内容**:
1. **スケジュール自動生成**
   - 故人登録時の法要スケジュール生成
   - 月参りスケジュール生成
   - ScheduleTemplate / Schedule テーブルの実装

2. **スケジュール管理**
   - スケジュール一覧（リスト表示）
   - スケジュール詳細
   - スケジュール編集（1回のみ / 指定日以降すべて）
   - スケジュールキャンセル

3. **スケジュール完了とお布施記録**
   - 完了時のお布施記録作成
   - 未受領フラグ

4. **お布施管理**
   - お布施金額種別マスタ
   - お布施記録一覧
   - お布施記録詳細・編集・削除
   - 手動お布施記録登録

5. **ダッシュボード改善**
   - 今日・明日のスケジュール表示
   - クイックアクセス

**成果物**:
- スケジュールが自動生成され、完了時にお布施記録が作成される状態

---

### 7.3 フェーズ3：高度な機能

**目標**: カレンダー表示、年度締め、ハガキ印刷

**期間**: 3〜4週間

**実装内容**:
1. **カレンダー表示**
   - React Big Calendar 導入（2.1 で採用済み）
   - 月表示・週表示・日表示
   - スケジュールのドラッグ&ドロップ編集（オプション）

2. **お布施集計**
   - 種別別集計
   - 月別集計
   - CSV出力

3. **年度締め機能**
   - 年度締め実行
   - 年度締め一時解除（閲覧用。タブを閉じると再ロック。編集は不可）
   - 締め後の編集制限

4. **法要案内ハガキ印刷**
   - 対象スケジュール選択
   - ハガキテンプレート（1パターン）
   - HTML/CSS + ブラウザ印刷（`window.print()`）

5. **Googleマップ連携**
   - 門徒の住所からGoogleマップ表示（門徒一覧・詳細）
   - 故人の墓の住所・霊園名からGoogleマップ表示（故人詳細）
   - 住所未入力時の通知

6. **データエクスポート（バックアップ）**
   - 全テーブルCSV出力
   - ZIPに圧縮（パスワードなし）
   - Resendで管理者にメール送信
   - Vercel Cron Jobsで月次自動実行

**成果物**:
- 実運用に必要な主要機能がすべて揃った状態

---

### 7.4 フェーズ4：管理機能・仕上げ

**目標**: ユーザー管理、権限設定、パスワードリセット、データインポート

**期間**: 2〜3週間

**実装内容**:
1. **ユーザー管理**
   - ユーザー一覧・登録・編集・削除
   - 所属寺院の設定（1ユーザー = 1寺院）

2. **権限管理**
   - 役割ごとのデフォルト権限
   - 管理者によるカスタム権限設定
   - 全画面・全APIでの権限チェック実装

3. **パスワードリセット**
   - リセット申請（メールアドレス入力）
   - Resendでリセットリンクをメール送信
   - パスワード変更

4. **データインポート（復元）**
   - バックアップZIPのアップロード
   - 復元実行
   - 復元対象テーブル選択

5. **UI/UX改善**
   - エラーメッセージの統一
   - ローディング表示
   - トースト通知
   - モバイル対応の最適化

6. **テスト**
   - 単体テスト（Service層）
   - E2Eテスト（主要フロー）

7. **ドキュメント整備**
   - ユーザーマニュアル（簡易版）
   - README更新

**成果物**:
- 本番運用可能な完成版

---

### 7.5 将来的な拡張（フェーズ5以降）

**優先度低・オプション機能**:
1. **ハガキテンプレート複数対応**
   - 複数のデザインパターン
   - カスタムテンプレート作成

2. **メール通知機能**
   - スケジュール前日の通知
   - 未受領のリマインド

3. **レポート機能**
   - 月次レポート自動生成
   - 年次レポート

4. **モバイルアプリ化**
   - React Nativeでのネイティブアプリ

5. **AI機能**
   - お布施金額の予測
   - 異常値検知

---

## 8. 補足資料

### 8.1 用語集

#### 8.1.1 仏教用語

| 用語 | 読み | 意味 |
|------|------|------|
| 門徒 | もんと | 浄土真宗における信徒。他宗では「檀家」と呼ばれる。 |
| 法名 | ほうみょう | 浄土真宗における戒名。「○○○○」の形式。 |
| 俗名 | ぞくみょう | 生前の名前。 |
| 月忌 | がっき | 毎月の命日。「月参り」とも。 |
| 年回 | ねんかい | 命日の周年法要。1周忌、3回忌、7回忌など。 |
| 初七日 | しょなのか | 亡くなってから7日目の法要。 |
| 四十九日 | しじゅうくにち | 亡くなってから49日目の法要（七七日）。 |
| 百箇日 | ひゃっかにち | 亡くなってから100日目の法要。 |
| お布施 | おふせ | 法要などの際に僧侶に渡す謝礼。 |

#### 8.1.2 年回の計算

| 年回 | 命日からの年数 | 例（命日2020/3/15の場合） |
|------|---------------|-------------------------|
| 1周忌 | 1年後 | 2021/3/15 |
| 3回忌 | 2年後 | 2022/3/15 |
| 7回忌 | 6年後 | 2026/3/15 |
| 13回忌 | 12年後 | 2032/3/15 |
| 17回忌 | 16年後 | 2036/3/15 |
| 23回忌 | 22年後 | 2042/3/15 |
| 27回忌 | 26年後 | 2046/3/15 |
| 33回忌 | 32年後 | 2052/3/15 |
| 50回忌 | 49年後 | 2069/3/15 |

**注意**: 「○回忌」は命日を1回目と数えるため、3回忌は2年後になる。

#### 8.1.3 七日法要の計算

| 法要 | 読み | 命日からの日数 | 計算方法 |
|------|------|---------------|---------|
| 初七日 | しょなのか | 7日目 | 命日を1日目と数えて7日目 |
| 二七日 | ふたなのか | 14日目 | 命日 + 13日 |
| 三七日 | みなのか | 21日目 | 命日 + 20日 |
| 四七日 | よなのか | 28日目 | 命日 + 27日 |
| 五七日 | いつなのか | 35日目 | 命日 + 34日 |
| 六七日 | むなのか | 42日目 | 命日 + 41日 |
| 七七日 | なななのか | 49日目 | 命日 + 48日 |
| 百箇日 | ひゃっかにち | 100日目 | 命日 + 99日 |

**計算例**:
- 命日: 2025年3月1日
- 初七日: 2025年3月7日（3/1 + 6日）
- 二七日: 2025年3月14日（3/1 + 13日）
- 七七日: 2025年4月18日（3/1 + 48日）

### 8.2 技術的な補足

#### 8.2.1 会計年度の計算ロジック

> ⚠️ **JST変換の注意**: JavaScriptの `Date` はUTCで動作する。Vercel（サーバー）では `new Date()` はUTC時刻を返すため、会計年度の判定に使用する前に必ずJSTに変換すること。
> 変換例: `const jstDate = new Date(date.getTime() + 9 * 60 * 60 * 1000);`
> または `toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })` で年月日を取得する。

```typescript
/**
 * 会計年度を計算する
 * @param date - 対象日付（JSTに変換済みのDateオブジェクトを渡すこと）
 * @param fiscalYearStartMonth - 会計年度開始月（1-12）
 * @returns 会計年度（例：2025）
 */
function getFiscalYear(date: Date, fiscalYearStartMonth: number): number {
  // ⚠️ このdateはJST変換済みであること。UTCのままだと日本時間の深夜0時〜9時の判定がズレる
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 0-11 → 1-12

  if (month < fiscalYearStartMonth) {
    return year - 1;
  }
  return year;
}

// 使用例
// 会計年度が4月開始の場合
getFiscalYear(new Date('2025-03-31'), 4); // 2024
getFiscalYear(new Date('2025-04-01'), 4); // 2025

// 会計年度が1月開始の場合
getFiscalYear(new Date('2024-12-31'), 1); // 2024
getFiscalYear(new Date('2025-01-01'), 1); // 2025
```

#### 8.2.2 ふりがな自動変換ロジック

```typescript
/**
 * カタカナをひらがなに変換
 * @param str - 変換対象文字列
 * @returns ひらがなに変換された文字列
 */
function convertToHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, (match) => {
    const chr = match.charCodeAt(0) - 0x60;
    return String.fromCharCode(chr);
  });
}

// 使用例
convertToHiragana('ヤマダタロウ'); // 'やまだたろう'
convertToHiragana('やまだたろう'); // 'やまだたろう'（変化なし）
convertToHiragana('ヤマダtarou'); // 'やまだtarou'
```

#### 8.2.3 Googleマップリンク生成

検索用URLを生成し、別タブで開くのみ。Maps JavaScript API は使用しないため **API キー不要**。

**門徒の住所用**:
```typescript
/**
 * 門徒の住所からGoogleマップ検索URLを生成
 * @param parishioner - 門徒情報
 * @returns GoogleマップURL または null
 */
function getParishionerMapUrl(parishioner: Parishioner): string | null {
  if (parishioner.address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parishioner.address)}`;
  }
  return null; // 住所未入力
}

// 使用例
const url = getParishionerMapUrl(parishioner);
if (url) {
  window.open(url, '_blank');
} else {
  alert('住所未入力のためマップ表示不可');
}
```

**故人の墓の場所用**:
```typescript
/**
 * 故人の墓の場所からGoogleマップ検索URLを生成
 * @param deceased - 故人情報
 * @returns GoogleマップURL または null
 */
function getDeceasedGraveMapUrl(deceased: Deceased): string | null {
  // 優先順位: 墓の住所 > 霊園名 > なし
  if (deceased.graveAddress) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(deceased.graveAddress)}`;
  }
  if (deceased.graveCemeteryName) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(deceased.graveCemeteryName)}`;
  }
  return null; // 情報未入力
}

// 使用例
const url = getDeceasedGraveMapUrl(deceased);
if (url) {
  window.open(url, '_blank');
} else {
  alert('墓の住所または霊園名が登録されていません。');
}
```

#### 8.2.4 享年計算ロジック

```typescript
/**
 * 享年を計算
 * @param birthDate - 生年月日
 * @param deathDate - 命日
 * @returns 享年
 */
function calculateAge(birthDate: Date, deathDate: Date): number {
  const birth = new Date(birthDate);
  const death = new Date(deathDate);
  
  let age = death.getFullYear() - birth.getFullYear();
  const monthDiff = death.getMonth() - birth.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && death.getDate() < birth.getDate())) {
    age--;
  }
  
  return age;
}

// 使用例
calculateAge(new Date('1950-05-20'), new Date('2020-03-15')); // 69
```

### 8.3 環境変数一覧

以下の環境変数を `.env` ファイルで管理する。

```bash
# データベース
DATABASE_URL="postgresql://..."

# 認証
NEXTAUTH_SECRET="ランダムな文字列"
NEXTAUTH_URL="https://your-domain.com"

# 初期セットアップ（初回のみ使用。管理者作成後は参照されない）
SETUP_CODE="ABC123XYZ456"

# メール送信（Resend）
# SMTPは使用しない。パスワードリセット・バックアップ送信はすべてResendで行う。
RESEND_API_KEY="re_xxxxxxxxxxxxxxxxxx"      # Resendダッシュボードで取得
RESEND_FROM_EMAIL="noreply@resend.dev"      # 送信元アドレス（独自ドメインがあれば変更）

# バックアップ
# ZIPはパスワードなし。メール送信のTLS暗号化で通信を保護する。
# 送信先はDBの role=manager の全ユーザーのメールアドレスから取得するため、原則として下記は未使用。
# 管理者が0件の場合のフォールバック用として定義のみ残す場合は、実装で利用する。
BACKUP_EMAIL="manager@example.com"            # （未使用またはフォールバック用）通常は送信先はDBの管理者一覧から取得
```

### 8.4 参考情報

#### 8.4.1 関連リンク
- **Next.js公式ドキュメント**: https://nextjs.org/docs
- **Prisma公式ドキュメント**: https://www.prisma.io/docs
- **Auth.js公式ドキュメント**: https://authjs.dev/
- **Tailwind CSS公式ドキュメント**: https://tailwindcss.com/docs
- **Zod公式ドキュメント**: https://zod.dev/

#### 8.4.2 開発ツール
- **VSCode拡張機能**:
  - Prisma
  - Tailwind CSS IntelliSense
  - ESLint
  - Prettier

#### 8.4.3 デプロイ先
- **Vercel**: https://vercel.com/
- **Supabase**: https://supabase.com/
- **Railway**: https://railway.app/

---

## おわりに

このPRDは、浄土真宗寺院管理システムの完全な仕様書です。Claude Codeでの実装時には、このPRDを参照しながら進めてください。

仕様変更が発生した場合は、このPRDを更新し、バージョン番号を上げてください。

---

**変更履歴**:
- **v1.0.0** (2025-02-14): 初版作成
- **v1.0.1** (2025-02-15): 2.7バックアップZIP表記修正（パスワード付き→なし）。1.4・スキーマのisSharedを「閲覧・編集可能」に統一。年度締め一時解除をB案（閲覧用のみ・APIでは編集不可）に整理。BACKUP_EMAIL注記、所属寺院表示ルール、3.4年度締め制限の注記を追加。
- **v1.0.2** (2025-02-15): 技術スタックの明確化。カレンダーを React Big Calendar に採用（FullCalendar は差し替え検討可）。Auth.js v5 と Next.js 14 公式ガイド準拠を明記。Googleマップは URL で開くのみ・API キー不要を 2.1 と 8.2.3 に追記。Vercel Cron の 10 秒制限の記述を削除（現時点では仕様に含めない方針）。
- **v1.0.3** (2025-02-15): AI実装向けの整理。実装時の注意（冒頭）、プロジェクト作成場所（リポジトリルート）を 7.1 に明記。API 設計方針（URL・メソッド）と API エラーレスポンス形式を追加。テストを書くタイミング（フェーズ1〜3は任意、フェーズ4で整備）。ESLint/Prettier 方針（6.5.4）を追加。
