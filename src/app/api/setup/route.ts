// 初期セットアップ API（PRD 4.1.1）
import { NextRequest, NextResponse } from 'next/server';
import { setupSchema } from '@/features/auth';
import { isSetupComplete, performSetup } from '@/features/auth/auth.service';

/** GET: セットアップ済みかどうかを返す */
export async function GET() {
  try {
    const completed = await isSetupComplete();
    return NextResponse.json({ isSetupComplete: completed });
  } catch {
    return NextResponse.json({ error: 'サーバーエラーが発生しました' }, { status: 500 });
  }
}

/** POST: 初期セットアップ実行 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // バリデーション
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const result = await performSetup(parsed.data);

    return NextResponse.json(
      { message: 'セットアップが完了しました', ...result },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('セットアップコード') ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
