// データエクスポート - DB操作（Prismaクエリのみ）
import { getClient } from '@/lib/prisma';

/** 全テーブルデータ取得（論理削除含む、パスワードハッシュ除外） */
export async function fetchAllTablesForExport(templeId: string) {
  const [
    temples,
    parishioners,
    deceased,
    scheduleTemplates,
    schedules,
    offeringTypes,
    offerings,
    fiscalYearClosings,
    users,
  ] = await Promise.all([
    // Temple
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, name, "nameKana", type, "postalCode", address, "phoneNumber", "fiscalYearStartMonth", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM temples WHERE id = $1`,
      templeId
    ),
    // Parishioner
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templeId", "familyName", "familyNameKana", "givenName", "givenNameKana", "postalCode", address, "phoneNumber", "monthlyMemorialDay", "monthlyVisitEnabled", "isShared", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM parishioners WHERE "templeId" = $1`,
      templeId
    ),
    // Deceased（門徒経由）
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT d.id, d."parishionerId", d."secularName", d."secularNameKana", d."buddhistName", d."birthDate", d."deathDate", d.gender, d."gravePostalCode", d."graveAddress", d."graveCemeteryName", d."performShonichi", d."performFutananoka", d."performMinanoka", d."performYonanoka", d."performItsunanoka", d."performMunanoka", d."performNanananoka", d."performHyakkaichi", d."nenka1st", d."nenka3rd", d."nenka7th", d."nenka13th", d."nenka17th", d."nenka23rd", d."nenka27th", d."nenka33rd", d."nenka50th", d.memo, d."createdAt", d."createdBy", d."updatedAt", d."updatedBy", d."deletedAt", d."deletedBy" FROM deceased d JOIN parishioners p ON d."parishionerId" = p.id WHERE p."templeId" = $1`,
      templeId
    ),
    // ScheduleTemplate
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templeId", "parishionerId", "deceasedId", "scheduleType", "repeatPattern", "repeatDay", "nenkaType", "sevenDaysType", "effectiveFrom", "effectiveUntil", "isActive", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM schedule_templates WHERE "templeId" = $1`,
      templeId
    ),
    // Schedule
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templateId", "templeId", "parishionerId", "deceasedId", "scheduleType", "scheduledDate", "scheduledTime", label, "isActive", "isCompleted", "completedAt", "isModified", "exceptionType", "originalDate", "offeringId", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM schedules WHERE "templeId" = $1`,
      templeId
    ),
    // OfferingType（全寺院共通マスタ）
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, name, code, "displayOrder", "isActive", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM offering_types`
    ),
    // Offering
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templeId", "parishionerId", "deceasedId", "offeringTypeId", amount, "offeringDate", "isCollected", "collectedAt", "fiscalYear", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM offerings WHERE "templeId" = $1`,
      templeId
    ),
    // FiscalYearClosing
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, "templeId", "fiscalYear", "isClosed", "closedAt", "closedBy", "totalAmount", "offeringCount", memo, "createdAt", "createdBy", "updatedAt", "updatedBy" FROM fiscal_year_closings WHERE "templeId" = $1`,
      templeId
    ),
    // User（passwordHash 除外）
    getClient().$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, email, name, "nameKana", role, "templeId", "isActive", "lastLoginAt", memo, "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt", "deletedBy" FROM users WHERE "templeId" = $1`,
      templeId
    ),
  ]);

  return {
    temples,
    parishioners,
    deceased,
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
  const managers = await getClient().user.findMany({
    where: { templeId, role: 'manager', isActive: true },
    select: { email: true },
  });
  return managers.map((m) => m.email);
}

/** 全寺院IDを取得（cron用） */
export async function findAllTempleIds(): Promise<string[]> {
  const temples = await getClient().temple.findMany({
    select: { id: true },
  });
  return temples.map((t) => t.id);
}
