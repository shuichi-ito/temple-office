// 自寺院情報取得 API（認証済みユーザーの所属寺院を返す）
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getTempleById } from '@/features/temple/temple.service';

/** GET /api/temple/me — ログインユーザーの寺院情報 */
export async function GET() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    const temple = await getTempleById(session.user.templeId);

    return NextResponse.json({
      temple: {
        id: temple.id,
        name: temple.name,
        address: temple.address,
        postalCode: temple.postalCode,
        phoneNumber: temple.phoneNumber,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
