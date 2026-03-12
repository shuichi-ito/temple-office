---
paths:
  - "src/app/api/**"
  - "src/features/**/*.ts"
---

# APIルート・バリデーション・権限パターン

## Zod バリデーションの規約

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

## route.ts の実装パターン（api-utils ヘルパー）

- 新規 route.ts を作成する際は `src/lib/api-utils.ts` のヘルパー関数を使う。認証・バリデーション・エラー処理を直書きしない
- **`requireAuth(permissionFn?)`**: セッション取得 + アカウント有効性チェック + 権限チェック。未認証→401、アカウント無効→401（「アカウントが無効化されています」）、権限なし→403。毎リクエストDBから `isActive` を確認するため、ログイン済みユーザーが無効化された場合も即座に拒否される
- **`validateBody(body, schema)`**: Zod バリデーション。失敗→400（issues 配列）
- **`handleError(error, mapping?, defaultStatus?)`**: catch ブロック用。キーワード→ステータスのマッピング
- 実装パターンは `src/app/api/parishioner/[id]/route.ts` を参照
- 認証不要のエンドポイント（setup, password-reset）では `requireAuth` を省略し、`validateBody` と `handleError` のみ使用する
- `import { auth } from '@/lib/auth'` を route.ts で直接使わない（`requireAuth` 経由で使う）

## 楽観的ロック（Optimistic Locking）の実装パターン

- 全 PATCH エンドポイントに `updatedAt` ベースの競合検出を適用する（PRD 3.4.9）
- **サービス層**: edit 関数に `clientUpdatedAt?: string` 引数を追加し、既存レコード取得後に `assertNotStale(existing.updatedAt, clientUpdatedAt)` を呼ぶ（`src/lib/optimistic-lock.ts`）
- **APIルート層**: リクエストボディから `updatedAt` を **Zod バリデーション前に** 分離（`const { updatedAt: clientUpdatedAt, ...data } = body`）し、サービスに渡す。`handleError` に `['他のユーザー', 409]` マッピングを追加
- **フロントエンド**: GET レスポンスの `updatedAt` を `useRef` で保持し、PATCH リクエストのボディに `updatedAt` として含める
- `clientUpdatedAt` が未送信の場合はチェックをスキップする（後方互換性を維持）
- 仮想スケジュールID（`virtual-*`）の場合は楽観的ロックをスキップする

## 権限チェックの一元管理（src/lib/role.ts）

- 権限チェック関数（`canViewParishioner` 等）は `src/lib/role.ts` に一元定義する。各 service ファイルに個別定義しない
- `PERMISSION_MAP` がどのロールがどの権限を持つかの **唯一の定義**。新しい権限を追加する場合はここに1行追加する
- 新しいロールを追加する場合は `ROLES` 配列・`ROLE_LABELS`・`ROLE_BADGE_STYLES` に追加し、`PERMISSION_MAP` の各権限に必要に応じてロールを追加する
- route.ts からの権限関数 import は `@/lib/role` から行う（`@/features/*/service` からではない）
- UI でのロール表示ラベル・バッジスタイルも `@/lib/role` の `ROLE_LABELS` / `ROLE_BADGE_STYLES` を使う（ローカル定義しない）
- `user.service.ts` の `user.role === 'manager'`（最後の管理者削除防止）はドメインロジックであり、権限チェックではないため `role.ts` の対象外

## カスタム権限（UserPermission）の動作ルール

- `requireAuth` は **ロールベースチェック → カスタム権限チェック** の2段階で権限を判定する
- **管理者**: 全権限 `true`。カスタム権限（UserPermission テーブル）は完全に無視される。カスタム権限で `false` にしても効果なし
- **閲覧者**: 閲覧権限（`view:*`）のみ。カスタム権限は完全に無効
- **スタッフ**: カスタム権限が優先される。カスタム権限で `false` に設定すれば、ロールのデフォルトが `true` でも権限を制限できる
- **ロール変更時にカスタム権限はリセットしない**: スタッフ→閲覧者→スタッフのようにロールを一時変更して戻した場合、元のカスタム権限設定がそのまま残る
- **デフォルト権限の定義場所**: `getDefaultPermissions()` は `src/lib/role.ts` に定義。新しい権限を追加する場合は `PERMISSION_MAP` と `getDefaultPermissions` の両方を更新する
