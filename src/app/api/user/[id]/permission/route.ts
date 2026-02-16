// ユーザー権限 API（PRD 4.10.3）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { permissionSchema } from '@/features/user';
import {
  canEditUsers,
  getUserPermission,
  updateUserPermission,
} from '@/features/user/user.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/user/[id]/permission — 権限取得 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditUsers(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const permission = await getUserPermission(id);
    return NextResponse.json({ permission });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** PATCH /api/user/[id]/permission — 権限更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditUsers(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = permissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    await updateUserPermission(id, parsed.data, session.user.id);
    return NextResponse.json({ message: '権限を更新しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('見つかりません') ? 404 : message.includes('変更できません') ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
