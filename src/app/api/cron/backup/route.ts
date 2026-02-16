// 月次自動バックアップ Cron API（PRD 2.7, 6.2.1）
// Vercel Cron Jobs から毎月1日 UTC 21:00（JST 6:00）に呼び出し
import { NextRequest, NextResponse } from 'next/server';
import { executeBackupForAllTemples } from '@/features/export/export.service';

export async function GET(request: NextRequest) {
  try {
    // Vercel Cron の認証: CRON_SECRET ヘッダーで検証
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    const { results } = await executeBackupForAllTemples();

    const succeeded = results.filter((r) => !r.error).length;
    const failed = results.filter((r) => r.error).length;

    return NextResponse.json({
      message: `バックアップ完了: 成功 ${succeeded}件, 失敗 ${failed}件`,
      results,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    console.error('Cron バックアップエラー:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
