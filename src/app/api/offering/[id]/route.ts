// お布施記録詳細・更新・削除 API（PRD 4.6.4）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { updateOfferingSchema } from '@/features/offering';
import {
  canViewOffering,
  canEditOffering,
  getOfferingById,
  editOffering,
  removeOffering,
} from '@/features/offering/offering.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/offering/[id] — お布施記録詳細 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewOffering(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const offering = await getOfferingById(id);

    return NextResponse.json({ offering });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === 'お布施記録が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** PATCH /api/offering/[id] — お布施記録更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditOffering(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = updateOfferingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const offering = await editOffering(id, parsed.data, session.user.templeId, session.user.id);

    return NextResponse.json({ message: 'お布施記録を更新しました', offering });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === 'お布施記録が見つかりません' ? 404
      : message.includes('締め済み') ? 403
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** DELETE /api/offering/[id] — お布施記録論理削除 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditOffering(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    await removeOffering(id, session.user.templeId, session.user.id);

    return NextResponse.json({ message: 'お布施記録を削除しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === 'お布施記録が見つかりません' ? 404
      : message.includes('締め済み') ? 403
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
