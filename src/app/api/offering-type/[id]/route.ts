// お布施種別 更新・削除 API（PRD 4.6.1）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { updateOfferingTypeSchema } from '@/features/offering';
import {
  canManageOfferingType,
  editOfferingType,
  removeOfferingType,
} from '@/features/offering/offering.service';

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/offering-type/[id] — お布施種別更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canManageOfferingType(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = updateOfferingTypeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    await editOfferingType(id, parsed.data, session.user.id);
    return NextResponse.json({ message: 'お布施種別を更新しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('見つかりません') ? 404 : message.includes('既に使用') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** DELETE /api/offering-type/[id] — お布施種別無効化（論理削除） */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canManageOfferingType(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    await removeOfferingType(id, session.user.id);
    return NextResponse.json({ message: 'お布施種別を無効化しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('見つかりません') ? 404
      : message.includes('してください') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
