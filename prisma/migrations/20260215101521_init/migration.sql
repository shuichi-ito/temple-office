-- CreateTable
CREATE TABLE "temples" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKana" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "postalCode" TEXT,
    "address" TEXT,
    "phoneNumber" TEXT,
    "fiscalYearStartMonth" INTEGER NOT NULL,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "temples_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parishioners" (
    "id" TEXT NOT NULL,
    "templeId" TEXT NOT NULL,
    "familyName" TEXT NOT NULL,
    "familyNameKana" TEXT NOT NULL,
    "givenName" TEXT,
    "givenNameKana" TEXT,
    "postalCode" TEXT,
    "address" TEXT NOT NULL,
    "phoneNumber" TEXT,
    "monthlyMemorialDay" INTEGER,
    "monthlyVisitEnabled" BOOLEAN NOT NULL DEFAULT false,
    "isShared" BOOLEAN NOT NULL DEFAULT false,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "parishioners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deceased" (
    "id" TEXT NOT NULL,
    "parishionerId" TEXT NOT NULL,
    "secularName" TEXT NOT NULL,
    "secularNameKana" TEXT NOT NULL,
    "buddhistName" TEXT NOT NULL,
    "birthDate" TIMESTAMP(3),
    "deathDate" TIMESTAMP(3) NOT NULL,
    "gender" TEXT NOT NULL,
    "gravePostalCode" TEXT,
    "graveAddress" TEXT,
    "graveCemeteryName" TEXT,
    "performSevenDays" BOOLEAN NOT NULL DEFAULT false,
    "performHyakkaichi" BOOLEAN NOT NULL DEFAULT false,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "deceased_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nenka_settings" (
    "id" TEXT NOT NULL,
    "deceasedId" TEXT NOT NULL,
    "nenkaType" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "nenka_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_templates" (
    "id" TEXT NOT NULL,
    "templeId" TEXT NOT NULL,
    "parishionerId" TEXT,
    "deceasedId" TEXT,
    "scheduleType" TEXT NOT NULL,
    "repeatPattern" TEXT,
    "repeatDay" INTEGER,
    "nenkaType" TEXT,
    "sevenDaysType" TEXT,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveUntil" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "schedule_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedules" (
    "id" TEXT NOT NULL,
    "templateId" TEXT,
    "templeId" TEXT NOT NULL,
    "parishionerId" TEXT,
    "deceasedId" TEXT,
    "scheduleType" TEXT NOT NULL,
    "scheduledDate" TIMESTAMP(3) NOT NULL,
    "label" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "isModified" BOOLEAN NOT NULL DEFAULT false,
    "offeringId" TEXT,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offering_types" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "offering_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offerings" (
    "id" TEXT NOT NULL,
    "templeId" TEXT NOT NULL,
    "parishionerId" TEXT NOT NULL,
    "deceasedId" TEXT,
    "offeringTypeId" TEXT NOT NULL,
    "amount" INTEGER,
    "offeringDate" TIMESTAMP(3) NOT NULL,
    "isCollected" BOOLEAN NOT NULL DEFAULT false,
    "collectedAt" TIMESTAMP(3),
    "fiscalYear" INTEGER NOT NULL,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "offerings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fiscal_year_closings" (
    "id" TEXT NOT NULL,
    "templeId" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "closedAt" TIMESTAMP(3),
    "closedBy" TEXT,
    "totalAmount" INTEGER,
    "offeringCount" INTEGER,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,

    CONSTRAINT "fiscal_year_closings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKana" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "templeId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_permissions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "canViewParishioner" BOOLEAN NOT NULL DEFAULT true,
    "canEditParishioner" BOOLEAN NOT NULL DEFAULT false,
    "canViewDeceased" BOOLEAN NOT NULL DEFAULT true,
    "canEditDeceased" BOOLEAN NOT NULL DEFAULT false,
    "canViewSchedule" BOOLEAN NOT NULL DEFAULT true,
    "canEditSchedule" BOOLEAN NOT NULL DEFAULT false,
    "canCompleteSchedule" BOOLEAN NOT NULL DEFAULT false,
    "canViewOffering" BOOLEAN NOT NULL DEFAULT true,
    "canEditOffering" BOOLEAN NOT NULL DEFAULT false,
    "canExportOffering" BOOLEAN NOT NULL DEFAULT false,
    "canCloseFiscalYear" BOOLEAN NOT NULL DEFAULT false,
    "canUnlockFiscalYear" BOOLEAN NOT NULL DEFAULT false,
    "canManageTemple" BOOLEAN NOT NULL DEFAULT false,
    "canManageOfferingType" BOOLEAN NOT NULL DEFAULT false,
    "canViewUser" BOOLEAN NOT NULL DEFAULT false,
    "canEditUser" BOOLEAN NOT NULL DEFAULT false,
    "canDeleteUser" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL,

    CONSTRAINT "user_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "isUsed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "parishioners_templeId_idx" ON "parishioners"("templeId");

-- CreateIndex
CREATE INDEX "parishioners_familyNameKana_idx" ON "parishioners"("familyNameKana");

-- CreateIndex
CREATE INDEX "deceased_parishionerId_idx" ON "deceased"("parishionerId");

-- CreateIndex
CREATE INDEX "deceased_deathDate_idx" ON "deceased"("deathDate");

-- CreateIndex
CREATE UNIQUE INDEX "nenka_settings_deceasedId_nenkaType_key" ON "nenka_settings"("deceasedId", "nenkaType");

-- CreateIndex
CREATE INDEX "schedule_templates_templeId_idx" ON "schedule_templates"("templeId");

-- CreateIndex
CREATE INDEX "schedule_templates_parishionerId_idx" ON "schedule_templates"("parishionerId");

-- CreateIndex
CREATE INDEX "schedule_templates_deceasedId_idx" ON "schedule_templates"("deceasedId");

-- CreateIndex
CREATE UNIQUE INDEX "schedules_offeringId_key" ON "schedules"("offeringId");

-- CreateIndex
CREATE INDEX "schedules_templeId_scheduledDate_idx" ON "schedules"("templeId", "scheduledDate");

-- CreateIndex
CREATE INDEX "schedules_parishionerId_scheduledDate_idx" ON "schedules"("parishionerId", "scheduledDate");

-- CreateIndex
CREATE INDEX "schedules_isActive_isCompleted_scheduledDate_idx" ON "schedules"("isActive", "isCompleted", "scheduledDate");

-- CreateIndex
CREATE UNIQUE INDEX "offering_types_code_key" ON "offering_types"("code");

-- CreateIndex
CREATE INDEX "offerings_templeId_fiscalYear_offeringDate_idx" ON "offerings"("templeId", "fiscalYear", "offeringDate");

-- CreateIndex
CREATE INDEX "offerings_parishionerId_offeringDate_idx" ON "offerings"("parishionerId", "offeringDate");

-- CreateIndex
CREATE INDEX "offerings_isCollected_offeringDate_idx" ON "offerings"("isCollected", "offeringDate");

-- CreateIndex
CREATE UNIQUE INDEX "fiscal_year_closings_templeId_fiscalYear_key" ON "fiscal_year_closings"("templeId", "fiscalYear");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_templeId_idx" ON "users"("templeId");

-- CreateIndex
CREATE UNIQUE INDEX "user_permissions_userId_key" ON "user_permissions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_key" ON "password_reset_tokens"("token");

-- CreateIndex
CREATE INDEX "password_reset_tokens_token_idx" ON "password_reset_tokens"("token");

-- CreateIndex
CREATE INDEX "password_reset_tokens_userId_idx" ON "password_reset_tokens"("userId");

-- AddForeignKey
ALTER TABLE "parishioners" ADD CONSTRAINT "parishioners_templeId_fkey" FOREIGN KEY ("templeId") REFERENCES "temples"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deceased" ADD CONSTRAINT "deceased_parishionerId_fkey" FOREIGN KEY ("parishionerId") REFERENCES "parishioners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nenka_settings" ADD CONSTRAINT "nenka_settings_deceasedId_fkey" FOREIGN KEY ("deceasedId") REFERENCES "deceased"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_templates" ADD CONSTRAINT "schedule_templates_templeId_fkey" FOREIGN KEY ("templeId") REFERENCES "temples"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_templates" ADD CONSTRAINT "schedule_templates_parishionerId_fkey" FOREIGN KEY ("parishionerId") REFERENCES "parishioners"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_templates" ADD CONSTRAINT "schedule_templates_deceasedId_fkey" FOREIGN KEY ("deceasedId") REFERENCES "deceased"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "schedule_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_templeId_fkey" FOREIGN KEY ("templeId") REFERENCES "temples"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_parishionerId_fkey" FOREIGN KEY ("parishionerId") REFERENCES "parishioners"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_deceasedId_fkey" FOREIGN KEY ("deceasedId") REFERENCES "deceased"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "offerings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offerings" ADD CONSTRAINT "offerings_templeId_fkey" FOREIGN KEY ("templeId") REFERENCES "temples"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offerings" ADD CONSTRAINT "offerings_parishionerId_fkey" FOREIGN KEY ("parishionerId") REFERENCES "parishioners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offerings" ADD CONSTRAINT "offerings_deceasedId_fkey" FOREIGN KEY ("deceasedId") REFERENCES "deceased"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offerings" ADD CONSTRAINT "offerings_offeringTypeId_fkey" FOREIGN KEY ("offeringTypeId") REFERENCES "offering_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiscal_year_closings" ADD CONSTRAINT "fiscal_year_closings_templeId_fkey" FOREIGN KEY ("templeId") REFERENCES "temples"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_templeId_fkey" FOREIGN KEY ("templeId") REFERENCES "temples"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
