// 門徒詳細・更新・削除 API（PRD 4.3.3, 4.3.4）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { updateParishionerSchema } from '@/features/parishioner';
import {
  canViewParishioner,
  canEditParishioner,
  getParishionerById,
  editParishioner,
  removeParishioner,
} from '@/features/parishioner/parishioner.service';
import {
  rescheduleMonthlyFromDate,
} from '@/features/schedule/schedule.service';
import {
  findMonthlyTemplateByParishionerId,
} from '@/features/schedule/schedule.repository';

type RouteParams = { params: Promise<{ id: string }> };

/** アクセス権チェック: 自寺院の門徒 または isShared=true */
function canAccessParishioner(
  parishioner: { templeId: string; isShared: boolean },
  userTempleId: string
): boolean {
  return parishioner.templeId === userTempleId || parishioner.isShared;
}

/** GET /api/parishioner/[id] — 門徒詳細取得 */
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

    return NextResponse.json({ parishioner });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '門徒が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** PATCH /api/parishioner/[id] — 門徒更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditParishioner(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await getParishionerById(id);

    if (!canAccessParishioner(existing, session.user.templeId)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();
    // スケジュール再生成オプションを分離
    const { rescheduleFrom, ...updateData } = body;
    const parsed = updateParishionerSchema.safeParse(updateData);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const parishioner = await editParishioner(id, parsed.data, session.user.id);

    // 月忌日変更時のスケジュール再生成（PRD 4.3.3, 4.5.5）
    // rescheduleFrom が指定されていれば「指定日以降すべて変更」
    if (rescheduleFrom && parsed.data.monthlyMemorialDay) {
      const template = await findMonthlyTemplateByParishionerId(id);
      if (template) {
        await rescheduleMonthlyFromDate(
          template.id,
          parsed.data.monthlyMemorialDay,
          new Date(rescheduleFrom),
          existing.templeId,
          id,
          session.user.id
        );
      }
    }

    return NextResponse.json({ message: '門徒情報を更新しました', parishioner });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '門徒が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** DELETE /api/parishioner/[id] — 門徒論理削除 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditParishioner(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await getParishionerById(id);

    if (!canAccessParishioner(existing, session.user.templeId)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    await removeParishioner(id, session.user.id);
    return NextResponse.json({ message: '門徒を削除しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('見つかりません') ? 404
      : message.includes('してください') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
