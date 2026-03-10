// スケジュールキャンセル解除 API
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, handleError } from '@/lib/api-utils';
import { canCancelSchedule } from '@/lib/role';
import { restoreSchedule } from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/schedule/[id]/restore — キャンセル済みスケジュールを復元 */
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

    const schedule = await restoreSchedule(id, authResult.session.user.id, clientUpdatedAt);

    return NextResponse.json({ message: 'キャンセルを解除しました', schedule });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['キャンセルされていません', 400], ['完了済み', 400], ['他のユーザー', 409]]);
  }
}
