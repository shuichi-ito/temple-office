// スケジュール一括変更 API（PRD 4.5.4 — 指定日以降を再生成）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { scheduleRescheduleSchema } from '@/features/schedule';
import {
  canEditSchedule,
  getScheduleById,
  rescheduleMonthlyFromDate,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** POST /api/schedule/[id]/reschedule — 月参りの一括変更 */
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
    const parsed = scheduleRescheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    // 元のスケジュールからテンプレートIDと門徒IDを取得
    const schedule = await getScheduleById(id);
    if (!schedule.templateId) {
      return NextResponse.json(
        { error: 'テンプレートに紐づかないスケジュールは一括変更できません' },
        { status: 400 }
      );
    }
    if (schedule.scheduleType !== 'monthly') {
      return NextResponse.json(
        { error: '一括変更は月参りスケジュールのみ対応しています' },
        { status: 400 }
      );
    }

    const newTemplate = await rescheduleMonthlyFromDate(
      schedule.templateId,
      parsed.data.newDay,
      new Date(parsed.data.effectiveFrom),
      session.user.templeId,
      schedule.parishioner?.id ?? '',
      session.user.id
    );

    return NextResponse.json({
      message: 'スケジュールを一括変更しました',
      template: newTemplate,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === 'スケジュールが見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
