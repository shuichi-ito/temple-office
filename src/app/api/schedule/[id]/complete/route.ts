// スケジュール完了 API（PRD 4.5.3 — お布施記録作成トランザクション）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { scheduleCompleteSchema } from '@/features/schedule';
import {
  canEditSchedule,
  completeSchedule,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** POST /api/schedule/[id]/complete — スケジュール完了 + お布施記録作成 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditSchedule(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = scheduleCompleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const result = await completeSchedule({
      scheduleId: id,
      templeId: session.user.templeId,
      offeringTypeId: parsed.data.offeringTypeId,
      amount: parsed.data.amount,
      isCollected: parsed.data.isCollected,
      memo: parsed.data.memo,
      userId: session.user.id,
    });

    return NextResponse.json({
      message: 'スケジュールを完了し、お布施記録を作成しました',
      schedule: result.schedule,
      offering: result.offering,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('見つかりません') ? 404
      : message.includes('締め済み') ? 403
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
