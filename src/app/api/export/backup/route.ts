// 手動バックアップ実行 API（PRD 4.9.1, 6.2.2）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import {
  canExecuteBackup,
  executeBackupAndSend,
  generateBackupZip,
} from '@/features/export/export.service';

/** POST /api/export/backup — 手動バックアップ実行（メール送信） */
export async function POST() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canExecuteBackup(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { sentTo } = await executeBackupAndSend(session.user.templeId);

    return NextResponse.json({
      message: 'バックアップを送信しました',
      sentTo,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** GET /api/export/backup — バックアップZIPダウンロード */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canExecuteBackup(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const zipBuffer = await generateBackupZip(session.user.templeId);
    const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const filename = `backup_${dateStr}.zip`;

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
