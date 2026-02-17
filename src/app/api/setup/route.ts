// 初期セットアップ API（PRD 4.1.1）
import { NextRequest, NextResponse } from 'next/server';
import { validateBody, handleError } from '@/lib/api-utils';
import { setupSchema } from '@/features/auth';
import { isSetupComplete, performSetup } from '@/features/auth/auth.service';

/** GET: セットアップ済みかどうかを返す */
export async function GET() {
  try {
    const completed = await isSetupComplete();
    return NextResponse.json({ isSetupComplete: completed });
  } catch (error) {
    return handleError(error);
  }
}

/** POST: 初期セットアップ実行 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // バリデーション
    const validation = validateBody(body, setupSchema);
    if (!validation.ok) return validation.response;

    const result = await performSetup(validation.data);

    return NextResponse.json(
      { message: 'セットアップが完了しました', ...result },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error, [['セットアップコード', 401]], 400);
  }
}
