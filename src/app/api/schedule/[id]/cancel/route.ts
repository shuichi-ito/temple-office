// スケジュールキャンセル API（PRD 4.5.2）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, handleError } from '@/lib/api-utils';
import { canCancelSchedule } from '@/lib/role';
import {
  cancelSchedule,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/schedule/[id]/cancel — スケジュールキャンセル（isActive=false） */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canCancelSchedule);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;

    // 楽観的ロック用 updatedAt を取得（ボディがある場合）
    let clientUpdatedAt: string | undefined;
    try {
      const body = await request.json();
      clientUpdatedAt = body.updatedAt;
    } catch {
      // ボディなしの場合は楽観的ロックをスキップ
    }

    const schedule = await cancelSchedule(id, authResult.session.user.id, clientUpdatedAt);

    return NextResponse.json({ message: 'スケジュールをキャンセルしました', schedule });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['他のユーザー', 409]]);
  }
}
