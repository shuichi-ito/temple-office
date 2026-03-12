# データ整合性ルール

## Prisma: `getClient()` を使う（`prisma` 直接インポート禁止）

- repository では必ず `import { getClient } from '@/lib/prisma'` → `getClient().model.op()` を使う
- `import prisma from '@/lib/prisma'` は使用禁止（トランザクションへの自動参加が壊れる）

## 日付はJSTタイムゾーンで計算する

- 表示: `src/lib/date-utils.ts` の `formatDate()` / `formatDateTime()` を使う（`toLocaleDateString` 直接使用は禁止）
- API側の「今日/今月」境界計算: `getJSTTodayStart()` / `getJSTMonthStart()` / `getJSTMonthEnd()` を使う
- `new Date(year, month, date)` でのローカル境界計算は禁止（Vercel UTC環境で9時間ずれる）

## 無効化と論理削除を混同しない

- `isActive = false`（無効化）: 一覧に残り、再有効化可能。`deletedAt` はセットしない
- `deletedAt` セット（論理削除）: `$extends` により一覧から消える。復元不可
- 「無効化ボタン」の実装で `softDelete` 系関数を呼ばない
- `isActive` を持つモデル: `Deceased`, `OfferingType`, `Parishioner`, `User`
