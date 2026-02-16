// 門徒一覧・登録 API（PRD 4.3.1, 4.3.2）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createParishionerSchema } from '@/features/parishioner';
import {
  canViewParishioner,
  canEditParishioner,
  getParishioners,
  registerParishioner,
} from '@/features/parishioner/parishioner.service';

/** GET /api/parishioner — 門徒一覧取得 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewParishioner(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;

    const parishioners = await getParishioners({
      search,
      templeId: session.user.templeId,
    });
    return NextResponse.json({ parishioners });
  } catch {
    return NextResponse.json({ error: 'サーバーエラーが発生しました' }, { status: 500 });
  }
}

/** POST /api/parishioner — 門徒登録 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditParishioner(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createParishionerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const parishioner = await registerParishioner(
      parsed.data,
      session.user.templeId,
      session.user.id
    );
    return NextResponse.json({ message: '門徒を登録しました', parishioner }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
