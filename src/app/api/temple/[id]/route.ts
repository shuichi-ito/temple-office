// 寺院詳細・更新・削除 API（PRD 4.2.3）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { updateTempleSchema } from '@/features/temple';
import {
  canManageTemple,
  getTempleById,
  editTemple,
  removeTemple,
} from '@/features/temple/temple.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/temple/[id] — 寺院詳細取得 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canManageTemple(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const temple = await getTempleById(id);
    return NextResponse.json({ temple });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '寺院が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** PATCH /api/temple/[id] — 寺院更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canManageTemple(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = updateTempleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const temple = await editTemple(id, parsed.data, session.user.id);
    return NextResponse.json({ message: '寺院情報を更新しました', temple });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '寺院が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** DELETE /api/temple/[id] — 寺院論理削除 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canManageTemple(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    await removeTemple(id, session.user.id);
    return NextResponse.json({ message: '寺院を削除しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('見つかりません') ? 404
      : message.includes('削除してください') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
