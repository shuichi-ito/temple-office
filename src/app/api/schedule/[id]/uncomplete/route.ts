// スケジュール完了取消 API
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, handleError } from '@/lib/api-utils';
import { canCompleteSchedule } from '@/lib/role';
import { uncompleteSchedule } from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/schedule/[id]/uncomplete — 完了済みスケジュールの完了取消 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canCompleteSchedule);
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

    const result = await uncompleteSchedule(id, authResult.session.user.id, clientUpdatedAt);

    return NextResponse.json({ message: 'スケジュールの完了を取り消しました', ...result });
  } catch (error) {
    return handleError(error, [
      ['見つかりません', 404],
      ['他のユーザー', 409],
      ['締め済み', 400],
      ['完了していません', 400],
    ]);
  }
}
