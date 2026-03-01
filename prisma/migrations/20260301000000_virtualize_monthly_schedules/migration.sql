-- 月参りスケジュール仮想化マイグレーション
-- Schedule テーブルに例外管理用カラムを追加し、既存の月参りレコードを変換する

-- Step 1: カラム追加
ALTER TABLE "schedules" ADD COLUMN "exceptionType" TEXT;
ALTER TABLE "schedules" ADD COLUMN "originalDate" TIMESTAMP(3);

-- Step 2: インデックス追加
CREATE INDEX "schedules_templateId_originalDate_idx" ON "schedules"("templateId", "originalDate");

-- Step 3: 既存データの変換
-- 3a: キャンセル済み月参り → CANCELLED例外に変換
UPDATE "schedules"
SET "exceptionType" = 'CANCELLED',
    "originalDate" = "scheduledDate"
WHERE "scheduleType" = 'monthly'
  AND "deletedAt" IS NULL
  AND "isActive" = false
  AND "isCompleted" = false;

-- 3b: 変更済み月参り（日程変更された実施前レコード）→ RESCHEDULED例外に変換
-- originalDate はテンプレートの repeatDay から算出（同月の repeatDay 日）
UPDATE "schedules" s
SET "exceptionType" = 'RESCHEDULED',
    "originalDate" = (
      SELECT MAKE_TIMESTAMP(
        EXTRACT(YEAR FROM s."scheduledDate")::int,
        EXTRACT(MONTH FROM s."scheduledDate")::int,
        LEAST(st."repeatDay", EXTRACT(DAY FROM (
          DATE_TRUNC('month', s."scheduledDate") + INTERVAL '1 month' - INTERVAL '1 day'
        ))::int),
        0, 0, 0
      )
      FROM "schedule_templates" st
      WHERE st."id" = s."templateId"
    )
WHERE s."scheduleType" = 'monthly'
  AND s."deletedAt" IS NULL
  AND s."isModified" = true
  AND s."isActive" = true
  AND s."isCompleted" = false
  AND s."templateId" IS NOT NULL;

-- 3c: 未完了・未変更・アクティブな月参り → 論理削除（仮想化で不要になるため）
UPDATE "schedules"
SET "deletedAt" = NOW(),
    "deletedBy" = 'system-migration'
WHERE "scheduleType" = 'monthly'
  AND "deletedAt" IS NULL
  AND "isCompleted" = false
  AND "isActive" = true
  AND "isModified" = false;
