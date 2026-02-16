// データインポート（復元）- ビジネスロジック（PRD 4.9.2）
import JSZip from 'jszip';
import {
  getRestorableTableNames,
  restoreTableData,
} from './import.repository';

/** 復元実行権限（PRD 6.2.3: owner のみ） */
export function canRestore(role: string): boolean {
  return role === 'owner';
}

/** 復元可能テーブル一覧を返す */
export function listRestorableTables(): string[] {
  return getRestorableTableNames();
}

/** CSVテキストをパースしてレコード配列に変換 */
function parseCsv(csvText: string): Record<string, string>[] {
  // BOM除去
  const text = csvText.replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');

  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    rows.push(row);
  }

  return rows;
}

/** CSVの1行をパース（ダブルクォートのエスケープ対応） */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);

  return result;
}

/**
 * ZIPファイルの内容を検証し、含まれるテーブル一覧を返す
 */
export async function validateBackupZip(
  zipBuffer: ArrayBuffer
): Promise<{ tables: string[]; errors: string[] }> {
  const zip = await JSZip.loadAsync(zipBuffer);
  const restorableNames = getRestorableTableNames();

  const tables: string[] = [];
  const errors: string[] = [];

  for (const [filename] of Object.entries(zip.files)) {
    if (!filename.endsWith('.csv')) continue;

    // ファイル名から テーブル名を抽出: "{tableName}_{date}.csv"
    const match = filename.match(/^(.+?)_\d{8}\.csv$/);
    if (!match) {
      errors.push(`不明なファイル形式: ${filename}`);
      continue;
    }

    const tableName = match[1];
    if (!restorableNames.includes(tableName)) {
      errors.push(`不明なテーブル: ${tableName}`);
      continue;
    }

    tables.push(tableName);
  }

  if (tables.length === 0 && errors.length === 0) {
    errors.push('有効なCSVファイルが見つかりませんでした');
  }

  return { tables, errors };
}

/**
 * 復元を実行する
 * @param zipBuffer ZIPファイルのバッファ
 * @param selectedTables 復元対象テーブル名リスト（空なら全テーブル）
 */
export async function executeRestore(
  zipBuffer: ArrayBuffer,
  selectedTables: string[]
): Promise<{ results: { table: string; count: number; error?: string }[] }> {
  const zip = await JSZip.loadAsync(zipBuffer);

  // 復元順序（外部キー制約を考慮）
  const restoreOrder = [
    'temples',
    'users',
    'parishioners',
    'deceased',
    'nenka_settings',
    'schedule_templates',
    'offering_types',
    'schedules',
    'offerings',
    'fiscal_year_closings',
  ];

  const results: { table: string; count: number; error?: string }[] = [];

  // テーブル名→ファイル名のマッピング
  const tableToFile: Record<string, string> = {};
  for (const filename of Object.keys(zip.files)) {
    if (!filename.endsWith('.csv')) continue;
    const match = filename.match(/^(.+?)_\d{8}\.csv$/);
    if (match) {
      tableToFile[match[1]] = filename;
    }
  }

  for (const tableName of restoreOrder) {
    // 選択されたテーブルのみ
    if (selectedTables.length > 0 && !selectedTables.includes(tableName)) {
      continue;
    }

    const filename = tableToFile[tableName];
    if (!filename) continue;

    try {
      const file = zip.files[filename];
      const csvText = await file.async('string');
      const rows = parseCsv(csvText);

      const count = await restoreTableData(tableName, rows);
      results.push({ table: tableName, count });
    } catch (e) {
      const error = e instanceof Error ? e.message : '不明なエラー';
      results.push({ table: tableName, count: 0, error });
    }
  }

  return { results };
}
