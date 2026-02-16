// お布施集計 API（PRD 4.6.5）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { offeringStatsSchema } from '@/features/offering';
import {
  canViewOffering,
  getOfferingMultiStats,
} from '@/features/offering/offering.service';

/** GET /api/offering/stats — 種別別お布施集計 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewOffering(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = offeringStatsSchema.safeParse({
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      parishionerId: searchParams.get('parishionerId') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const stats = await getOfferingMultiStats({
      templeId: session.user.templeId,
      from: new Date(parsed.data.from),
      to: new Date(parsed.data.to),
      parishionerId: parsed.data.parishionerId,
    });

    return NextResponse.json(stats);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
