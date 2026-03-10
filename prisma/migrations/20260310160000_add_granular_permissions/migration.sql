-- AlterTable: 権限カラムの細分化
-- 既存の edit 権限の値を新カラムにコピーする

-- 門徒管理
ALTER TABLE "user_permissions" ADD COLUMN "canCreateParishioner" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "user_permissions" ADD COLUMN "canDeleteParishioner" BOOLEAN NOT NULL DEFAULT false;
UPDATE "user_permissions" SET "canCreateParishioner" = "canEditParishioner", "canDeleteParishioner" = "canEditParishioner";

-- 故人管理
ALTER TABLE "user_permissions" ADD COLUMN "canCreateDeceased" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "user_permissions" ADD COLUMN "canDeleteDeceased" BOOLEAN NOT NULL DEFAULT false;
UPDATE "user_permissions" SET "canCreateDeceased" = "canEditDeceased", "canDeleteDeceased" = "canEditDeceased";

-- スケジュール管理
ALTER TABLE "user_permissions" ADD COLUMN "canCancelSchedule" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "user_permissions" ADD COLUMN "canCompleteSchedule" BOOLEAN NOT NULL DEFAULT false;
UPDATE "user_permissions" SET "canCancelSchedule" = "canEditSchedule", "canCompleteSchedule" = "canEditSchedule";

-- お布施管理
ALTER TABLE "user_permissions" ADD COLUMN "canCreateOffering" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "user_permissions" ADD COLUMN "canDeleteOffering" BOOLEAN NOT NULL DEFAULT false;
UPDATE "user_permissions" SET "canCreateOffering" = "canEditOffering", "canDeleteOffering" = "canEditOffering";
