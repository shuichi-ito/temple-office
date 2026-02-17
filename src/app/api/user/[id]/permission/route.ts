// ユーザー権限 API（PRD 4.10.3）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { permissionSchema } from '@/features/user';
import { canEditUsers } from '@/lib/role';
import {
  getUserPermission,
  updateUserPermission,
} from '@/features/user/user.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/user/[id]/permission — 権限取得 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canEditUsers);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const permission = await getUserPermission(id);
    return NextResponse.json({ permission });
  } catch (error) {
    return handleError(error);
  }
}

/** PATCH /api/user/[id]/permission — 権限更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canEditUsers);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const body = await request.json();
    const validation = validateBody(body, permissionSchema);
    if (!validation.ok) return validation.response;

    await updateUserPermission(id, validation.data, session.user.id);
    return NextResponse.json({ message: '権限を更新しました' });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['変更できません', 403]]);
  }
}
