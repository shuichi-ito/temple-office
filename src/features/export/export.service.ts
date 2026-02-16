// データエクスポート - ビジネスロジック（PRD 4.9.1）
import JSZip from 'jszip';
import { sendEmailWithAttachment } from '@/lib/mailer';
import {
  fetchAllTablesForExport,
  findOwnerEmails,
  findAllTempleIds,
} from './export.repository';

// ─── 権限チェック ───

/** バックアップ実行権限（PRD 6.2.2: owner / manager / staff） */
export function canExecuteBackup(role: string): boolean {
  return ['owner', 'manager', 'staff'].includes(role);
}

// ─── CSV生成 ───

/** 値をCSVフィールドとしてエスケープ */
function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = value instanceof Date
    ? value.toISOString()
    : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** レコード配列をCSV文字列に変換（BOM付きUTF-8） */
function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '\uFEFF';

  const headers = Object.keys(rows[0]);
  const headerLine = headers.join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvField(row[h])).join(',')
  );

  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n') + '\r\n';
}

// ─── ZIP生成 ───

/**
 * 指定寺院の全テーブルをCSV化しZIPバッファを生成
 * ファイル名: {テーブル名}_{日付}.csv
 */
export async function generateBackupZip(templeId: string): Promise<Buffer> {
  const tables = await fetchAllTablesForExport(templeId);
  const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');

  const zip = new JSZip();

  for (const [tableName, rows] of Object.entries(tables)) {
    const csv = toCsv(rows);
    zip.file(`${tableName}_${dateStr}.csv`, csv);
  }

  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  return buffer;
}

// ─── メール送信 ───

/**
 * バックアップZIPを生成してオーナーにメール送信（PRD 4.9.1）
 */
export async function executeBackupAndSend(templeId: string): Promise<{ sentTo: string[] }> {
  // オーナーのメールアドレス取得
  const emails = await findOwnerEmails(templeId);
  if (emails.length === 0) {
    // フォールバック: 環境変数
    const fallback = process.env.BACKUP_EMAIL;
    if (fallback) {
      emails.push(fallback);
    } else {
      throw new Error('バックアップ送信先のメールアドレスが見つかりません');
    }
  }

  // ZIP生成
  const zipBuffer = await generateBackupZip(templeId);

  const today = new Date();
  const dateLabel = today.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
  const filename = `backup_${dateStr}.zip`;

  // 各オーナーに送信
  for (const email of emails) {
    await sendEmailWithAttachment({
      to: email,
      subject: `【寺院管理システム】バックアップ（${dateLabel}）`,
      html: `<p>バックアップデータを添付します。</p><p>日付: ${dateLabel}</p>`,
      attachments: [{ filename, content: zipBuffer }],
    });
  }

  return { sentTo: emails };
}

/**
 * 全寺院のバックアップを実行（Cron Job 用）
 */
export async function executeBackupForAllTemples(): Promise<{ results: { templeId: string; sentTo: string[]; error?: string }[] }> {
  const templeIds = await findAllTempleIds();
  const results: { templeId: string; sentTo: string[]; error?: string }[] = [];

  for (const templeId of templeIds) {
    try {
      const { sentTo } = await executeBackupAndSend(templeId);
      results.push({ templeId, sentTo });
    } catch (e) {
      const error = e instanceof Error ? e.message : '不明なエラー';
      console.error(`バックアップ失敗 (temple=${templeId}):`, error);
      results.push({ templeId, sentTo: [], error });
    }
  }

  return { results };
}
