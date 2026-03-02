// パスワード変更 API（本人のみ）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { changePasswordServerSchema } from '@/features/user';
import { changePassword } from '@/features/user/user.service';

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/user/[id]/password — パスワード変更 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;

    // 本人以外は変更不可
    if (session.user.id !== id) {
      return NextResponse.json(
        { error: '自分自身のパスワードのみ変更できます' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validation = validateBody(body, changePasswordServerSchema);
    if (!validation.ok) return validation.response;

    await changePassword(id, validation.data.currentPassword, validation.data.newPassword);
    return NextResponse.json({ message: 'パスワードを変更しました' });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['正しくありません', 401]]);
  }
}
