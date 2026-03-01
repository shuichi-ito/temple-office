// ユーザー一覧・登録 API（PRD 4.10.1, 4.10.2）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { createUserSchema } from '@/features/user';
import { canViewUsers, canEditUsers } from '@/lib/role';
import {
  getUsers,
  registerUser,
} from '@/features/user/user.service';

/** GET /api/user — ユーザー一覧 */
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(canViewUsers);
    if (!authResult.ok) return authResult.response;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || undefined;

    const users = await getUsers({ search });
    return NextResponse.json({ users });
  } catch (error) {
    return handleError(error);
  }
}

/** POST /api/user — ユーザー登録 */
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(canEditUsers);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const body = await request.json();
    const validation = validateBody(body, createUserSchema);
    if (!validation.ok) return validation.response;

    const user = await registerUser(validation.data, session.user.id);

    return NextResponse.json(
      { message: 'ユーザーを登録しました', user: { id: user.id } },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error, [['既に登録', 409]]);
  }
}
