// ユーザー一覧・登録 API（PRD 4.10.1, 4.10.2）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createUserSchema } from '@/features/user';
import {
  canViewUsers,
  canEditUsers,
  getUsers,
  registerUser,
} from '@/features/user/user.service';

/** GET /api/user — ユーザー一覧 */
export async function GET() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewUsers(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const users = await getUsers(session.user.templeId);
    return NextResponse.json({ users });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST /api/user — ユーザー登録 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditUsers(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const user = await registerUser(parsed.data, session.user.id);

    return NextResponse.json(
      { message: 'ユーザーを登録しました', user: { id: user.id } },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('既に登録') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
