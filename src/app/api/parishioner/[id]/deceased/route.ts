// 門徒に紐づく故人一覧・登録 API（PRD 4.4.1, 4.4.2）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { createDeceasedSchema } from '@/features/deceased';
import { canViewParishioner, canCreateDeceased } from '@/lib/role';
import { getParishionerById } from '@/features/parishioner/parishioner.service';
import {
  getDeceasedByParishioner,
  registerDeceased,
  checkMonthlyDayStatus,
} from '@/features/deceased/deceased.service';

type RouteParams = { params: Promise<{ id: string }> };

/** アクセス権チェック: 自寺院の門徒 または isShared=true */
function canAccessParishioner(
  parishioner: { templeId: string; isShared: boolean },
  userTempleId: string
): boolean {
  return parishioner.templeId === userTempleId || parishioner.isShared;
}

/** GET /api/parishioner/[id]/deceased — 門徒の故人一覧 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canViewParishioner);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const parishioner = await getParishionerById(id);

    if (!canAccessParishioner(parishioner, session.user.templeId)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const deceased = await getDeceasedByParishioner(id);

    // 月参り日のステータスも返す（故人登録画面で2人目以降の確認に使用）
    const monthlyDayStatus = await checkMonthlyDayStatus(id);

    return NextResponse.json({ deceased, monthlyDayStatus });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}

/** POST /api/parishioner/[id]/deceased — 故人登録 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canCreateDeceased);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id: parishionerId } = await params;
    const parishioner = await getParishionerById(parishionerId);

    if (!canAccessParishioner(parishioner, session.user.templeId)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();

    // updateMonthlyDay, enableMonthlyVisit, rescheduleFrom は createDeceasedSchema の外（追加パラメータ）
    const { updateMonthlyDay, enableMonthlyVisit, rescheduleFrom, ...deceasedData } = body;

    const validation = validateBody(deceasedData, createDeceasedSchema);
    if (!validation.ok) return validation.response;

    const deceased = await registerDeceased(
      validation.data,
      parishionerId,
      session.user.templeId,
      session.user.id,
      updateMonthlyDay === true,
      enableMonthlyVisit === true,
      rescheduleFrom ? String(rescheduleFrom) : undefined
    );
    return NextResponse.json(
      { message: '故人を登録しました。スケジュールが自動生成されました。', deceased },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}
