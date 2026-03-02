// データエクスポート - DB操作（Prismaクエリのみ）
import prisma from '@/lib/prisma';

/** 全テーブルデータ取得（論理削除含む、パスワードハッシュ除外） */
export async function fetchAllTablesForExport(templeId: string) {
  const [
    temples,
    parishioners,
    deceased,
    nenkaSettings,
    scheduleTemplates,
    schedules,
    offeringTypes,
    offerings,
    fiscalYearClosings,
    users,
  ] = await Promise.all([
    // Temple
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, name, "nameKana", type, "postalCode", address, "phoneNumber", "fiscalYearStartMonth", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM temples WHERE id = $1`,
      templeId
    ),
    // Parishioner
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templeId", "familyName", "familyNameKana", "givenName", "givenNameKana", "postalCode", address, "phoneNumber", "monthlyMemorialDay", "monthlyVisitEnabled", "isShared", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM parishioners WHERE "templeId" = $1`,
      templeId
    ),
    // Deceased（門徒経由）
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT d.id, d."parishionerId", d."secularName", d."secularNameKana", d."buddhistName", d."birthDate", d."deathDate", d.gender, d."gravePostalCode", d."graveAddress", d."graveCemeteryName", d."performShonichi", d."performFutananoka", d."performMinanoka", d."performYonanoka", d."performItsunanoka", d."performMunanoka", d."performNanananoka", d."performHyakkaichi", d.memo, d."createdAt", d."createdBy", d."updatedAt", d."updatedBy", d."deletedAt", d."deletedBy" FROM deceased d JOIN parishioners p ON d."parishionerId" = p.id WHERE p."templeId" = $1`,
      templeId
    ),
    // NenkaSettings（故人→門徒経由）
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT ns.id, ns."deceasedId", ns."nenkaType", ns."isEnabled", ns."createdAt", ns."createdBy", ns."updatedAt", ns."updatedBy", ns."deletedAt", ns."deletedBy" FROM nenka_settings ns JOIN deceased d ON ns."deceasedId" = d.id JOIN parishioners p ON d."parishionerId" = p.id WHERE p."templeId" = $1`,
      templeId
    ),
    // ScheduleTemplate
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templeId", "parishionerId", "deceasedId", "scheduleType", "repeatPattern", "repeatDay", "nenkaType", "sevenDaysType", "effectiveFrom", "effectiveUntil", "isActive", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM schedule_templates WHERE "templeId" = $1`,
      templeId
    ),
    // Schedule
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templateId", "templeId", "parishionerId", "deceasedId", "scheduleType", "scheduledDate", "scheduledTime", label, "isActive", "isCompleted", "completedAt", "isModified", "exceptionType", "originalDate", "offeringId", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM schedules WHERE "templeId" = $1`,
      templeId
    ),
    // OfferingType（全寺院共通マスタ）
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, name, code, "displayOrder", "isActive", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM offering_types`
    ),
    // Offering
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templeId", "parishionerId", "deceasedId", "offeringTypeId", amount, "offeringDate", "isCollected", "collectedAt", "fiscalYear", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM offerings WHERE "templeId" = $1`,
      templeId
    ),
    // FiscalYearClosing
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templeId", "fiscalYear", "isClosed", "closedAt", "closedBy", "totalAmount", "offeringCount", memo, "createdAt", "createdBy", "updatedAt", "updatedBy" FROM fiscal_year_closings WHERE "templeId" = $1`,
      templeId
    ),
    // User（passwordHash 除外）
    prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, email, name, "nameKana", role, "templeId", "isActive", "lastLoginAt", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM users WHERE "templeId" = $1`,
      templeId
    ),
  ]);

  return {
    temples,
    parishioners,
    deceased,
    nenka_settings: nenkaSettings,
    schedule_templates: scheduleTemplates,
    schedules,
    offering_types: offeringTypes,
    offerings,
    fiscal_year_closings: fiscalYearClosings,
    users,
  };
}

/** 指定寺院の管理者メールアドレス一覧を取得 */
export async function findOwnerEmails(templeId: string): Promise<string[]> {
  const managers = await prisma.user.findMany({
    where: { templeId, role: 'manager', isActive: true },
    select: { email: true },
  });
  return managers.map((m) => m.email);
}

/** 全寺院IDを取得（cron用） */
export async function findAllTempleIds(): Promise<string[]> {
  const temples = await prisma.temple.findMany({
    select: { id: true },
  });
  return temples.map((t) => t.id);
}
