// スケジュールキャンセル API（PRD 4.5.2）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import {
  canEditSchedule,
  cancelSchedule,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/schedule/[id]/cancel — スケジュールキャンセル（isActive=false） */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditSchedule(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const schedule = await cancelSchedule(id, session.user.id);

    return NextResponse.json({ message: 'スケジュールをキャンセルしました', schedule });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === 'スケジュールが見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
