// データインポート - DB操作（PRD 4.9.2）
import { getClient, withTransaction } from '@/lib/prisma';

// テーブル名とPrismaモデルのマッピング
// テーブルごとにupsert（id衝突時は上書き、新規は挿入）でリストアする
const tableConfig: Record<string, { tableName: string; idField: string }> = {
  temples: { tableName: 'temples', idField: 'id' },
  parishioners: { tableName: 'parishioners', idField: 'id' },
  deceased: { tableName: 'deceased', idField: 'id' },
  schedule_templates: { tableName: 'schedule_templates', idField: 'id' },
  schedules: { tableName: 'schedules', idField: 'id' },
  offering_types: { tableName: 'offering_types', idField: 'id' },
  offerings: { tableName: 'offerings', idField: 'id' },
  fiscal_year_closings: { tableName: 'fiscal_year_closings', idField: 'id' },
  users: { tableName: 'users', idField: 'id' },
};

/** 復元可能なテーブル一覧 */
export function getRestorableTableNames(): string[] {
  return Object.keys(tableConfig);
}

/**
 * テーブルデータを復元する（upsert方式）
 * 外部キー制約の順序を考慮して実行する
 */
export async function restoreTableData(
  tableName: string,
  rows: Record<string, unknown>[]
): Promise<number> {
  const config = tableConfig[tableName];
  if (!config) {
    throw new Error(`不明なテーブル: ${tableName}`);
  }

  if (rows.length === 0) return 0;

  let restored = 0;

  // トランザクション内でバッチ処理
  await withTransaction(async () => {
    const client = getClient();
    for (const row of rows) {
      const id = row[config.idField] as string;
      if (!id) continue;

      // カラムを適切にキャスト
      const data = castRowValues(tableName, row);

      // upsert: 既存レコードは上書き、新規レコードは挿入
      await client.$executeRawUnsafe(
        buildUpsertQuery(config.tableName, data, config.idField),
        ...Object.values(data)
      );
      restored++;
    }
  });

  return restored;
}

/** SQL upsert クエリを構築 */
function buildUpsertQuery(
  tableName: string,
  data: Record<string, unknown>,
  idField: string
): string {
  const columns = Object.keys(data);
  const placeholders = columns.map((_, i) => `$${i + 1}`);
  const updateSet = columns
    .filter((c) => c !== idField)
    .map((col) => {
      const idx = columns.indexOf(col) + 1;
      return `"${col}" = $${idx}`;
    })
    .join(', ');

  return `INSERT INTO ${tableName} (${columns.map((c) => `"${c}"`).join(', ')})
    VALUES (${placeholders.join(', ')})
    ON CONFLICT ("${idField}") DO UPDATE SET ${updateSet}`;
}

/** CSV値をDBの型に合わせてキャスト */
function castRowValues(
  tableName: string,
  row: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(row)) {
    if (value === '' || value === undefined) {
      result[key] = null;
    } else if (isDateField(key)) {
      result[key] = value ? new Date(value as string) : null;
    } else if (isBooleanField(key)) {
      result[key] = value === 'true' || value === true;
    } else if (isIntegerField(tableName, key)) {
      result[key] = value !== null ? parseInt(String(value), 10) : null;
    } else if (isNumericField(tableName, key)) {
      result[key] = value !== null ? parseFloat(String(value)) : null;
    } else {
      result[key] = value;
    }
  }

  return result;
}

function isDateField(key: string): boolean {
  return [
    'createdAt', 'updatedAt', 'deletedAt', 'closedAt', 'completedAt',
    'collectedAt', 'lastLoginAt', 'birthDate', 'deathDate',
    'effectiveFrom', 'effectiveUntil', 'scheduledDate', 'offeringDate',
    'originalDate',
  ].includes(key);
}

function isBooleanField(key: string): boolean {
  return [
    'isActive', 'isShared', 'monthlyVisitEnabled',
    'isClosed', 'isCompleted', 'isModified', 'isCollected',
    'performShonichi', 'performFutananoka', 'performMinanoka',
    'performYonanoka', 'performItsunanoka', 'performMunanoka',
    'performNanananoka', 'performHyakkaichi',
    'nenka1st', 'nenka3rd', 'nenka7th', 'nenka13th',
    'nenka17th', 'nenka23rd', 'nenka27th', 'nenka33rd', 'nenka50th',
  ].includes(key);
}

function isIntegerField(tableName: string, key: string): boolean {
  if (key === 'monthlyMemorialDay') return true;
  if (key === 'displayOrder') return true;
  if (key === 'repeatDay') return true;
  if (key === 'fiscalYear') return true;
  if (key === 'fiscalYearStartMonth') return true;
  if (key === 'offeringCount') return true;
  return false;
}

function isNumericField(tableName: string, key: string): boolean {
  if (key === 'amount') return true;
  if (key === 'totalAmount') return true;
  return false;
}
