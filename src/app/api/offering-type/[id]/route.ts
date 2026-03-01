// お布施種別 更新・削除 API（PRD 4.6.1）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { updateOfferingTypeSchema } from '@/features/offering';
import { canManageOfferingType } from '@/lib/role';
import {
  editOfferingType,
  removeOfferingType,
} from '@/features/offering/offering.service';

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/offering-type/[id] — お布施種別更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canManageOfferingType);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const body = await request.json();
    const { updatedAt: clientUpdatedAt, ...updateData } = body;
    const validation = validateBody(updateData, updateOfferingTypeSchema);
    if (!validation.ok) return validation.response;

    await editOfferingType(id, validation.data, session.user.id, clientUpdatedAt);
    return NextResponse.json({ message: 'お布施種別を更新しました' });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['既に使用', 409], ['他のユーザー', 409]]);
  }
}

/** DELETE /api/offering-type/[id] — お布施種別削除（論理削除） */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canManageOfferingType);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    await removeOfferingType(id, session.user.id);
    return NextResponse.json({ message: 'お布施種別を削除しました' });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['できません', 409]]);
  }
}
