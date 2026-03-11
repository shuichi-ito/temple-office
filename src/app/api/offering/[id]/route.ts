// お布施記録詳細・更新・削除 API（PRD 4.6.4）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { updateOfferingSchema } from '@/features/offering';
import { canViewOffering, canEditOffering, canDeleteOffering } from '@/lib/role';
import {
  getOfferingById,
  editOffering,
  removeOffering,
} from '@/features/offering/offering.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/offering/[id] — お布施記録詳細 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canViewOffering);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const offering = await getOfferingById(id);

    return NextResponse.json({ offering });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}

/** PATCH /api/offering/[id] — お布施記録更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canEditOffering);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const body = await request.json();
    const { updatedAt: clientUpdatedAt, ...updateData } = body;
    const validation = validateBody(updateData, updateOfferingSchema);
    if (!validation.ok) return validation.response;

    const offering = await editOffering(id, validation.data, session.user.templeId, session.user.id, clientUpdatedAt);

    return NextResponse.json({ message: 'お布施記録を更新しました', offering });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['締め済み', 403], ['他のユーザー', 409]]);
  }
}

/** DELETE /api/offering/[id] — お布施記録論理削除（受領済みはforce必須） */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canDeleteOffering);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const force = searchParams.get('force') === 'true';

    const result = await removeOffering(id, session.user.templeId, session.user.id, force);

    const message = result.action === 'reset'
      ? '受領情報をリセットしました'
      : 'お布施記録を削除しました';

    return NextResponse.json({ message, action: result.action });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['締め済み', 403], ['確認が必要', 409]]);
  }
}
