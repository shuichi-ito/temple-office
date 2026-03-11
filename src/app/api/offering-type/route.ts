// お布施種別一覧・登録 API（PRD 4.6.1）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { createOfferingTypeSchema } from '@/features/offering';
import { canViewOffering, canManageOfferingType } from '@/lib/role';
import {
  getOfferingTypes,
  registerOfferingType,
} from '@/features/offering/offering.service';

/** GET /api/offering-type — お布施種別一覧 */
export async function GET(request: NextRequest) {
  try {
    // 管理画面からのアクセスは管理者権限を要求
    const isManage = new URL(request.url).searchParams.get('manage') === 'true';
    const permissionFn = isManage ? canManageOfferingType : canViewOffering;
    const authResult = await requireAuth(permissionFn);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    // 管理者は無効な種別も含めて返す
    const includeInactive = canManageOfferingType(session.user.role);
    const offeringTypes = await getOfferingTypes(!includeInactive);

    return NextResponse.json({ offeringTypes });
  } catch (error) {
    return handleError(error);
  }
}

/** POST /api/offering-type — お布施種別登録 */
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(canManageOfferingType);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const body = await request.json();
    const validation = validateBody(body, createOfferingTypeSchema);
    if (!validation.ok) return validation.response;

    const type = await registerOfferingType(validation.data, session.user.id);

    return NextResponse.json(
      { message: 'お布施種別を登録しました', offeringType: { id: type.id } },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error, [['既に使用', 409]]);
  }
}
