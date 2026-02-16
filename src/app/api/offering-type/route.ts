// お布施種別一覧・登録 API（PRD 4.6.1）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createOfferingTypeSchema } from '@/features/offering';
import {
  canViewOffering,
  canManageOfferingType,
  getOfferingTypes,
  registerOfferingType,
} from '@/features/offering/offering.service';

/** GET /api/offering-type — お布施種別一覧 */
export async function GET() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewOffering(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    // 管理者は無効な種別も含めて返す
    const includeInactive = canManageOfferingType(session.user.role);
    const offeringTypes = await getOfferingTypes(!includeInactive);

    return NextResponse.json({ offeringTypes });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST /api/offering-type — お布施種別登録 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canManageOfferingType(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createOfferingTypeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const type = await registerOfferingType(parsed.data, session.user.id);

    return NextResponse.json(
      { message: 'お布施種別を登録しました', offeringType: { id: type.id } },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('既に使用') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
