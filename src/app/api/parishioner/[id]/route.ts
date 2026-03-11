// 門徒詳細・更新・削除 API（PRD 4.3.3, 4.3.4）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { updateParishionerSchema } from '@/features/parishioner';
import { canViewParishioner, canEditParishioner, canDeleteParishioner } from '@/lib/role';
import {
  getParishionerById,
  editParishioner,
  removeParishioner,
  deactivateParishionerService,
  activateParishionerService,
} from '@/features/parishioner/parishioner.service';
import {
  rescheduleMonthlyFromDate,
} from '@/features/schedule/schedule.service';
import { getJSTTodayStart } from '@/lib/date-utils';
import {
  findMonthlyTemplateByParishionerId,
  findLatestMonthlyTemplateByParishionerId,
  findAllActiveMonthlyTemplatesByParishionerId,
  createScheduleTemplate,
  updateScheduleTemplate,
} from '@/features/schedule/schedule.repository';

type RouteParams = { params: Promise<{ id: string }> };

/** アクセス権チェック: 自寺院の門徒 または isShared=true */
function canAccessParishioner(
  parishioner: { templeId: string; isShared: boolean },
  userTempleId: string
): boolean {
  return parishioner.templeId === userTempleId || parishioner.isShared;
}

/** GET /api/parishioner/[id] — 門徒詳細取得 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canViewParishioner);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const parishioner = await getParishionerById(id);

    if (!canAccessParishioner(parishioner, session.user.templeId)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    return NextResponse.json({ parishioner });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}

/** PATCH /api/parishioner/[id] — 門徒更新 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const body = await request.json();

    // 無効化/有効化リクエスト（isActive のみの場合）→ 削除権限でチェック
    const isDeactivateRequest = typeof body.isActive === 'boolean' && Object.keys(body).filter(k => k !== 'isActive' && k !== 'updatedAt').length === 0;
    const permissionFn = isDeactivateRequest ? canDeleteParishioner : canEditParishioner;

    const authResult = await requireAuth(permissionFn);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const existing = await getParishionerById(id);

    if (!canAccessParishioner(existing, session.user.templeId)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    if (isDeactivateRequest) {
      const parishioner = body.isActive
        ? await activateParishionerService(id, session.user.id)
        : await deactivateParishionerService(id, session.user.id);
      return NextResponse.json({ message: body.isActive ? '門徒を有効化しました' : '門徒を無効化しました', parishioner });
    }

    // スケジュール再生成オプション・楽観的ロック用 updatedAt・月参り開始/終了日を分離
    const { rescheduleFrom, monthlyVisitStartDate, monthlyVisitEndDate, updatedAt: clientUpdatedAt, ...updateData } = body;
    const validation = validateBody(updateData, updateParishionerSchema);
    if (!validation.ok) return validation.response;

    const parishioner = await editParishioner(id, validation.data, session.user.id, clientUpdatedAt);

    // 月忌日変更時のスケジュール再生成（PRD 4.3.3, 4.5.5）
    // rescheduleFrom が指定されていれば「指定日以降すべて変更」
    if (rescheduleFrom && validation.data.monthlyMemorialDay) {
      const template = await findMonthlyTemplateByParishionerId(id);
      if (template) {
        await rescheduleMonthlyFromDate(
          template.id,
          validation.data.monthlyMemorialDay,
          new Date(rescheduleFrom),
          existing.templeId,
          id,
          session.user.id
        );
      }
    }

    // monthlyVisitEnabled 変更時のテンプレート管理（月参り仮想化対応）
    if (validation.data.monthlyVisitEnabled !== undefined) {
      const wasEnabled = existing.monthlyVisitEnabled;
      const isNowEnabled = validation.data.monthlyVisitEnabled;
      const monthlyDay = parishioner.monthlyMemorialDay;

      if (!wasEnabled && isNowEnabled && monthlyDay) {
        // OFF → ON: 既存テンプレートがあれば再利用（effectiveUntil をクリア）、なければ新規作成
        const latestTemplate = await findLatestMonthlyTemplateByParishionerId(id);
        if (latestTemplate && latestTemplate.effectiveUntil) {
          // 終了済みテンプレートを再有効化（repeatDay・effectiveFrom も更新）
          const effectiveFrom = monthlyVisitStartDate
            ? new Date(monthlyVisitStartDate)
            : getJSTTodayStart();
          await updateScheduleTemplate(latestTemplate.id, {
            effectiveFrom,
            effectiveUntil: null,
            repeatDay: monthlyDay,
            updatedBy: session.user.id,
          });
        } else if (!latestTemplate) {
          // テンプレートなし → 新規作成
          const effectiveFrom = monthlyVisitStartDate
            ? new Date(monthlyVisitStartDate)
            : getJSTTodayStart();
          await createScheduleTemplate({
            templeId: existing.templeId,
            parishionerId: id,
            scheduleType: 'monthly',
            repeatPattern: 'monthly',
            repeatDay: monthlyDay,
            effectiveFrom,
            isActive: true,
            createdBy: session.user.id,
            updatedBy: session.user.id,
          });
        }
        // latestTemplate が存在し effectiveUntil が null（既に有効）→ 何もしない
      } else if (wasEnabled && !isNowEnabled) {
        // ON → OFF: 有効な月参りテンプレートを全件終了
        // findMonthlyTemplateByParishionerId は1件しか返さないため、
        // ON/OFF繰り返しで残った古いテンプレートが漏れるバグがあった
        const activeTemplates = await findAllActiveMonthlyTemplatesByParishionerId(id);
        const effectiveUntil = monthlyVisitEndDate
          ? new Date(monthlyVisitEndDate)
          : getJSTTodayStart();
        for (const tmpl of activeTemplates) {
          await updateScheduleTemplate(tmpl.id, {
            effectiveUntil,
            updatedBy: session.user.id,
          });
        }
      }
    }

    return NextResponse.json({ message: '門徒情報を更新しました', parishioner });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['他のユーザー', 409]]);
  }
}

/** DELETE /api/parishioner/[id] — 門徒論理削除 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canDeleteParishioner);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { id } = await params;
    const existing = await getParishionerById(id);

    if (!canAccessParishioner(existing, session.user.templeId)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    await removeParishioner(id, session.user.id);
    return NextResponse.json({ message: '門徒を削除しました' });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['してください', 409], ['できません', 409]]);
  }
}
