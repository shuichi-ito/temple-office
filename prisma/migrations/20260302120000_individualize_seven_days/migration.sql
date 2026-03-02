-- 七日法要チェックボックスの個別化（performSevenDays → 7個のBoolean）

-- 1. 新カラム追加（7個、デフォルト false）
ALTER TABLE "deceased" ADD COLUMN "performShonichi" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "performFutananoka" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "performMinanoka" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "performYonanoka" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "performItsunanoka" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "performMunanoka" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "performNanananoka" BOOLEAN NOT NULL DEFAULT false;

-- 2. データ移行: performSevenDays=true だった行は7個すべてtrue
UPDATE "deceased" SET
  "performShonichi" = true,
  "performFutananoka" = true,
  "performMinanoka" = true,
  "performYonanoka" = true,
  "performItsunanoka" = true,
  "performMunanoka" = true,
  "performNanananoka" = true
WHERE "performSevenDays" = true;

-- 3. 旧カラム削除
ALTER TABLE "deceased" DROP COLUMN "performSevenDays";
