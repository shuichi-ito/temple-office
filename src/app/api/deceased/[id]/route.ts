// 故人詳細・更新・削除 API（PRD 4.4.3, 4.4.4）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { updateDeceasedSchema } from '@/features/deceased';
import { canViewDeceased, canEditDeceased, canDeleteDeceased } from '@/lib/role';
import { getParishionerById } from '@/features/parishioner/parishioner.service';
import {
  getDeceasedById,
  editDeceased,
  removeDeceased,
  deactivateDeceasedService,
  activateDeceasedService,
  checkMonthlyDayStatus,
} from '@/features/deceased/deceased.service';
import { getCompletedCeremonyTypes } from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** 故人の門徒経由でアクセス権チェック */
async function checkDeceasedAccess(
  deceasedId: string,
  userTempleId: string,
  userRole: string,
  permissionType: 'view' | 'edit' | 'delete'
) {
  // 権限チェック
  const permissionFn = permissionType === 'delete' ? canDeleteDeceased
    : permissionType === 'edit' ? canEditDeceased
    : canViewDeceased;
  if (!permissionFn(userRole)) {
    return { error: '権限がありません', status: 403 };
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
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const result = await checkDeceasedAccess(id, session.user.templeId, session.user.role, 'view');
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    // 完了済み儀式種別を取得（編集画面のグレーアウト用）
    const completedCeremonyTypes = await getCompletedCeremonyTypes(id);

    // 月参り日ステータスを取得（命日変更時の月参り日確認ポップアップ用）
    const monthlyDayStatus = await checkMonthlyDayStatus(result.deceased.parishionerId);

    return NextResponse.json({ deceased: result.deceased, completedCeremonyTypes, monthlyDayStatus });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}

/** PATCH /api/deceased/[id] — 故人更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const body = await request.json();

    // 無効化/有効化リクエスト（isActive のみの場合）→ 削除権限でチェック
    const isDeactivateRequest = typeof body.isActive === 'boolean' && Object.keys(body).filter(k => k !== 'isActive' && k !== 'updatedAt').length === 0;
    const permissionFn = isDeactivateRequest ? canDeleteDeceased : canEditDeceased;

    const authResult = await requireAuth(permissionFn);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;

    if (isDeactivateRequest) {
      // 門徒経由のアクセス権チェック（寺院所属確認）
      const deleteAccessResult = await checkDeceasedAccess(id, session.user.templeId, session.user.role, 'delete');
      if ('error' in deleteAccessResult) {
        return NextResponse.json({ error: deleteAccessResult.error }, { status: deleteAccessResult.status });
      }
      const deceased = body.isActive
        ? await activateDeceasedService(id, session.user.id)
        : await deactivateDeceasedService(id, session.user.id);
      return NextResponse.json({ message: body.isActive ? '故人を有効化しました' : '故人を無効化しました', deceased });
    }

    // 通常の編集リクエスト → 門徒経由のアクセス権チェック
    const accessResult = await checkDeceasedAccess(id, session.user.templeId, session.user.role, 'edit');
    if ('error' in accessResult) {
      return NextResponse.json({ error: accessResult.error }, { status: accessResult.status });
    }

    // regenerateSchedules / effectiveFrom / updatedAt / updateMonthlyDay / rescheduleFrom はスキーマ外パラメータ
    const { regenerateSchedules, effectiveFrom, updatedAt: clientUpdatedAt, updateMonthlyDay, rescheduleFrom, ...formData } = body;
    const validation = validateBody(formData, updateDeceasedSchema);
    if (!validation.ok) return validation.response;

    const deceased = await editDeceased(id, validation.data, session.user.id, {
      regenerateSchedules: !!regenerateSchedules,
      effectiveFrom: typeof effectiveFrom === 'string' ? effectiveFrom : undefined,
      templeId: session.user.templeId,
      clientUpdatedAt,
      updateMonthlyDay: !!updateMonthlyDay,
      rescheduleFrom: typeof rescheduleFrom === 'string' ? rescheduleFrom : undefined,
    });
    return NextResponse.json({ message: '故人情報を更新しました', deceased });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['他のユーザー', 409]]);
  }
}

/** DELETE /api/deceased/[id] — 故人論理削除（テンプレート・スケジュールも連鎖削除） */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canDeleteDeceased);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const accessResult = await checkDeceasedAccess(id, session.user.templeId, session.user.role, 'delete');
    if ('error' in accessResult) {
      return NextResponse.json({ error: accessResult.error }, { status: accessResult.status });
    }

    await removeDeceased(id, session.user.id);
    return NextResponse.json({ message: '故人を削除しました' });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['できません', 409]]);
  }
}
