// 寺院詳細・更新・削除 API（PRD 4.2.3）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { updateTempleSchema } from '@/features/temple';
import { canManageTemple } from '@/lib/role';
import {
  getTempleById,
  editTemple,
  removeTemple,
} from '@/features/temple/temple.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/temple/[id] — 寺院詳細取得 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canManageTemple);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const temple = await getTempleById(id);
    return NextResponse.json({ temple });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}

/** PATCH /api/temple/[id] — 寺院更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canManageTemple);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const body = await request.json();
    const { updatedAt: clientUpdatedAt, ...updateData } = body;
    const validation = validateBody(updateData, updateTempleSchema);
    if (!validation.ok) return validation.response;

    const temple = await editTemple(id, validation.data, session.user.id, clientUpdatedAt);
    return NextResponse.json({ message: '寺院情報を更新しました', temple });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['他のユーザー', 409]]);
  }
}

/** DELETE /api/temple/[id] — 寺院論理削除 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canManageTemple);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    await removeTemple(id, session.user.id);
    return NextResponse.json({ message: '寺院を削除しました' });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['削除してください', 409]]);
  }
}
