-- 年回設定を NenkaSettings テーブルから Deceased テーブルのカラムに移行

-- 1. 新カラム追加（9個、デフォルト false）
ALTER TABLE "deceased" ADD COLUMN "nenka1st" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "nenka3rd" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "nenka7th" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "nenka13th" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "nenka17th" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "nenka23rd" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "nenka27th" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "nenka33rd" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "deceased" ADD COLUMN "nenka50th" BOOLEAN NOT NULL DEFAULT false;

-- 2. データ移行: nenka_settings テーブルの isEnabled=true のレコードを Deceased カラムに反映
-- 論理削除されていない設定のみ移行する
UPDATE "deceased" d SET "nenka1st" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '1st' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

UPDATE "deceased" d SET "nenka3rd" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '3rd' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

UPDATE "deceased" d SET "nenka7th" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '7th' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

UPDATE "deceased" d SET "nenka13th" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '13th' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

UPDATE "deceased" d SET "nenka17th" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '17th' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

UPDATE "deceased" d SET "nenka23rd" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '23rd' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

UPDATE "deceased" d SET "nenka27th" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '27th' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

UPDATE "deceased" d SET "nenka33rd" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '33rd' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

UPDATE "deceased" d SET "nenka50th" = true
FROM "nenka_settings" ns
WHERE ns."deceasedId" = d.id AND ns."nenkaType" = '50th' AND ns."isEnabled" = true AND ns."deletedAt" IS NULL;

-- 3. nenka_settings テーブル削除
DROP TABLE "nenka_settings";
