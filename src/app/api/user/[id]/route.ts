// ユーザー詳細・更新・削除 API（PRD 4.10）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { updateUserSchema } from '@/features/user';
import {
  canViewUsers,
  canEditUsers,
  getUserById,
  editUser,
  removeUser,
} from '@/features/user/user.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/user/[id] — ユーザー詳細 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewUsers(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const user = await getUserById(id);
    return NextResponse.json({ user });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === 'ユーザーが見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** PATCH /api/user/[id] — ユーザー更新 */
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
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    await editUser(id, parsed.data, session.user.id);
    return NextResponse.json({ message: 'ユーザーを更新しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('見つかりません') ? 404 : message.includes('変更できません') ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** DELETE /api/user/[id] — ユーザー論理削除 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditUsers(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    await removeUser(id, session.user.id);
    return NextResponse.json({ message: 'ユーザーを削除しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('見つかりません') ? 404
      : message.includes('削除できません') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
