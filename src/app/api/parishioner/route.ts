// 門徒一覧・登録 API（PRD 4.3.1, 4.3.2）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { createParishionerSchema } from '@/features/parishioner';
import { canViewParishioner, canCreateParishioner } from '@/lib/role';
import {
  getParishioners,
  registerParishioner,
} from '@/features/parishioner/parishioner.service';

/** GET /api/parishioner — 門徒一覧取得 */
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(canViewParishioner);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const parishioners = await getParishioners({
      search,
      templeId: session.user.templeId,
      includeInactive,
    });
    return NextResponse.json({ parishioners });
  } catch (error) {
    return handleError(error);
  }
}

/** POST /api/parishioner — 門徒登録 */
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(canCreateParishioner);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const body = await request.json();
    const validation = validateBody(body, createParishionerSchema);
    if (!validation.ok) return validation.response;

    const parishioner = await registerParishioner(
      validation.data,
      session.user.templeId,
      session.user.id
    );
    return NextResponse.json({ message: '門徒を登録しました', parishioner }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
