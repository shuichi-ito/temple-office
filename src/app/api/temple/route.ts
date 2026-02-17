// 寺院一覧・登録 API（PRD 4.2.1, 4.2.2）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { createTempleSchema } from '@/features/temple';
import { canManageTemple } from '@/lib/role';
import {
  getTemples,
  registerTemple,
} from '@/features/temple/temple.service';

/** GET /api/temple — 寺院一覧取得 */
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(canManageTemple);
    if (!authResult.ok) return authResult.response;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || undefined;

    const temples = await getTemples({ search });
    return NextResponse.json({ temples });
  } catch (error) {
    return handleError(error);
  }
}

/** POST /api/temple — 寺院登録 */
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(canManageTemple);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const body = await request.json();
    const validation = validateBody(body, createTempleSchema);
    if (!validation.ok) return validation.response;

    const temple = await registerTemple(validation.data, session.user.id);
    return NextResponse.json({ message: '寺院を登録しました', temple }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
