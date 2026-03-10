// 自寺院情報取得 API（認証済みユーザーの所属寺院を返す）
import { NextResponse } from 'next/server';
import { requireAuth, handleError } from '@/lib/api-utils';
import { getTempleById } from '@/features/temple/temple.service';

/** GET /api/temple/me — ログインユーザーの寺院情報 */
export async function GET() {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const temple = await getTempleById(session.user.templeId);

    return NextResponse.json({
      temple: {
        id: temple.id,
        name: temple.name,
        address: temple.address,
        postalCode: temple.postalCode,
        phoneNumber: temple.phoneNumber,
        fiscalYearStartMonth: temple.fiscalYearStartMonth,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
