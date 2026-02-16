// 故人詳細・更新・削除 API（PRD 4.4.3, 4.4.4）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { updateDeceasedSchema } from '@/features/deceased';
import {
  canViewParishioner,
  canEditParishioner,
  getParishionerById,
} from '@/features/parishioner/parishioner.service';
import {
  getDeceasedById,
  editDeceased,
  removeDeceased,
} from '@/features/deceased/deceased.service';

type RouteParams = { params: Promise<{ id: string }> };

/** 故人の門徒経由でアクセス権チェック */
async function checkDeceasedAccess(
  deceasedId: string,
  userTempleId: string,
  userRole: string,
  requireEdit: boolean
) {
  // 権限チェック
  if (requireEdit) {
    if (!canEditParishioner(userRole)) {
      return { error: '権限がありません', status: 403 };
    }
  } else {
    if (!canViewParishioner(userRole)) {
      return { error: '権限がありません', status: 403 };
    }
  }

  // 故人取得
  const deceased = await getDeceasedById(deceasedId);

  // 門徒経由でアクセス権チェック
  const parishioner = await getParishionerById(deceased.parishionerId);
  if (parishioner.templeId !== userTempleId && !parishioner.isShared) {
    return { error: '権限がありません', status: 403 };
  }

  return { deceased };
}

/** GET /api/deceased/[id] — 故人詳細取得 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    const { id } = await params;
    const result = await checkDeceasedAccess(id, session.user.templeId, session.user.role, false);
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ deceased: result.deceased });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '故人が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** PATCH /api/deceased/[id] — 故人更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    const { id } = await params;
    const accessResult = await checkDeceasedAccess(id, session.user.templeId, session.user.role, true);
    if ('error' in accessResult) {
      return NextResponse.json({ error: accessResult.error }, { status: accessResult.status });
    }

    const body = await request.json();
    // regenerateSchedules / effectiveFrom はスキーマ外パラメータ
    const { regenerateSchedules, effectiveFrom, ...formData } = body;
    const parsed = updateDeceasedSchema.safeParse(formData);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const deceased = await editDeceased(id, parsed.data, session.user.id, {
      regenerateSchedules: !!regenerateSchedules,
      effectiveFrom: typeof effectiveFrom === 'string' ? effectiveFrom : undefined,
      templeId: session.user.templeId,
    });
    return NextResponse.json({ message: '故人情報を更新しました', deceased });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '故人が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** DELETE /api/deceased/[id] — 故人論理削除（NenkaSettings も連鎖削除） */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    const { id } = await params;
    const accessResult = await checkDeceasedAccess(id, session.user.templeId, session.user.role, true);
    if ('error' in accessResult) {
      return NextResponse.json({ error: accessResult.error }, { status: accessResult.status });
    }

    await removeDeceased(id, session.user.id);
    return NextResponse.json({ message: '故人を削除しました' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === '故人が見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
