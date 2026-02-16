// お布施記録一覧・手動登録 API（PRD 4.6.2, 4.6.3）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createOfferingSchema, offeringSearchSchema } from '@/features/offering';
import {
  canViewOffering,
  canEditOffering,
  getOfferings,
  registerOffering,
} from '@/features/offering/offering.service';
import { getTempleById } from '@/features/temple/temple.service';

/** GET /api/offering — お布施記録一覧 */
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
    const parsed = offeringSearchSchema.safeParse({
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      offeringTypeId: searchParams.get('offeringTypeId') ?? undefined,
      isCollected: searchParams.get('isCollected') ?? undefined,
      parishionerId: searchParams.get('parishionerId') ?? undefined,
      fiscalYear: searchParams.get('fiscalYear') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const offerings = await getOfferings({
      templeId: session.user.templeId,
      from: parsed.data.from ? new Date(parsed.data.from) : undefined,
      to: parsed.data.to ? new Date(parsed.data.to) : undefined,
      offeringTypeId: parsed.data.offeringTypeId,
      isCollected: parsed.data.isCollected,
      parishionerId: parsed.data.parishionerId,
      fiscalYear: parsed.data.fiscalYear,
    });

    return NextResponse.json({ offerings });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST /api/offering — 手動お布施記録登録 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditOffering(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createOfferingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const temple = await getTempleById(session.user.templeId);
    const offering = await registerOffering(
      parsed.data,
      session.user.templeId,
      temple.fiscalYearStartMonth,
      session.user.id
    );

    return NextResponse.json(
      { message: 'お布施記録を登録しました', offering },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('締め済み') ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
