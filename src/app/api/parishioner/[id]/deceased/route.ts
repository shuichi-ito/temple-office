// 門徒に紐づく故人一覧・登録 API（PRD 4.4.1, 4.4.2）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createDeceasedSchema } from '@/features/deceased';
import {
  canViewParishioner,
  canEditParishioner,
} from '@/features/parishioner/parishioner.service';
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
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewParishioner(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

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
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '門徒が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** POST /api/parishioner/[id]/deceased — 故人登録 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditParishioner(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id: parishionerId } = await params;
    const parishioner = await getParishionerById(parishionerId);

    if (!canAccessParishioner(parishioner, session.user.templeId)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();

    // updateMonthlyDay は createDeceasedSchema の外（追加パラメータ）
    const { updateMonthlyDay, ...deceasedData } = body;

    const parsed = createDeceasedSchema.safeParse(deceasedData);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const deceased = await registerDeceased(
      parsed.data,
      parishionerId,
      session.user.templeId,
      session.user.id,
      updateMonthlyDay === true
    );
    return NextResponse.json(
      { message: '故人を登録しました。スケジュールが自動生成されました。', deceased },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '門徒が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
