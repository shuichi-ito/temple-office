// 寺院一覧・登録 API（PRD 4.2.1, 4.2.2）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createTempleSchema } from '@/features/temple';
import {
  canManageTemple,
  getTemples,
  registerTemple,
} from '@/features/temple/temple.service';

/** GET /api/temple — 寺院一覧取得 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canManageTemple(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || undefined;

    const temples = await getTemples({ search });
    return NextResponse.json({ temples });
  } catch {
    return NextResponse.json({ error: 'サーバーエラーが発生しました' }, { status: 500 });
  }
}

/** POST /api/temple — 寺院登録 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canManageTemple(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createTempleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const temple = await registerTemple(parsed.data, session.user.id);
    return NextResponse.json({ message: '寺院を登録しました', temple }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
