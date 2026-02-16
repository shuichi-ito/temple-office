// データ復元 API（PRD 4.9.2）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import {
  canRestore,
  validateBackupZip,
  executeRestore,
  listRestorableTables,
} from '@/features/import/import.service';

/** GET /api/import/restore — 復元可能テーブル一覧 */
export async function GET() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canRestore(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    return NextResponse.json({ tables: listRestorableTables() });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST /api/import/restore — 復元実行 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canRestore(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const selectedTablesRaw = formData.get('tables') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'ファイルを選択してください' }, { status: 400 });
    }

    if (!file.name.endsWith('.zip')) {
      return NextResponse.json({ error: 'ZIPファイルを選択してください' }, { status: 400 });
    }

    const zipBuffer = await file.arrayBuffer();

    // validate=true パラメータの場合は検証のみ
    const validate = formData.get('validate');
    if (validate === 'true') {
      const { tables, errors } = await validateBackupZip(zipBuffer);
      return NextResponse.json({ tables, errors });
    }

    // 復元対象テーブル
    const selectedTables = selectedTablesRaw
      ? JSON.parse(selectedTablesRaw) as string[]
      : [];

    // 復元実行
    const { results } = await executeRestore(zipBuffer, selectedTables);

    const hasErrors = results.some((r) => r.error);
    return NextResponse.json(
      {
        message: hasErrors ? '一部のテーブルで復元エラーが発生しました' : '復元が完了しました',
        results,
      },
      { status: hasErrors ? 207 : 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
