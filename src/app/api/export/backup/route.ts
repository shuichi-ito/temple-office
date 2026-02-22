// 手動バックアップ実行 API（PRD 4.9.1, 6.2.2）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, handleError } from '@/lib/api-utils';
import { toDateInputString } from '@/lib/date-utils';
import { canExecuteBackup } from '@/lib/role';
import {
  executeBackupAndSend,
  generateBackupZip,
} from '@/features/export/export.service';

/** POST /api/export/backup — 手動バックアップ実行（メール送信） */
export async function POST() {
  try {
    const authResult = await requireAuth(canExecuteBackup);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { sentTo } = await executeBackupAndSend(session.user.templeId);

    return NextResponse.json({
      message: 'バックアップを送信しました',
      sentTo,
    });
  } catch (error) {
    return handleError(error);
  }
}

/** GET /api/export/backup — バックアップZIPダウンロード */
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(canExecuteBackup);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const zipBuffer = await generateBackupZip(session.user.templeId);
    const dateStr = toDateInputString().replace(/-/g, '');
    const filename = `backup_${dateStr}.zip`;

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
