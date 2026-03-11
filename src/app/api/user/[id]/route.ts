// ユーザー詳細・更新・削除 API（PRD 4.10）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { updateUserSchema } from '@/features/user';
import { canViewUsers, canEditUsers } from '@/lib/role';
import {
  getUserById,
  editUser,
  removeUser,
} from '@/features/user/user.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/user/[id] — ユーザー詳細 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canViewUsers);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const user = await getUserById(id);
    return NextResponse.json({ user });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}

/** PATCH /api/user/[id] — ユーザー更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canEditUsers);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const body = await request.json();
    const { updatedAt: clientUpdatedAt, ...updateData } = body;
    const validation = validateBody(updateData, updateUserSchema);
    if (!validation.ok) return validation.response;

    await editUser(id, validation.data, session.user.id, clientUpdatedAt);
    const updatedUser = await getUserById(id);
    return NextResponse.json({ message: 'ユーザーを更新しました', user: updatedUser });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['変更できません', 403], ['他のユーザー', 409], ['使用できません', 400], ['無効化することはできません', 400]]);
  }
}

/** DELETE /api/user/[id] — ユーザー論理削除 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canEditUsers);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    await removeUser(id, session.user.id);
    return NextResponse.json({ message: 'ユーザーを削除しました' });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['削除できません', 409]]);
  }
}
