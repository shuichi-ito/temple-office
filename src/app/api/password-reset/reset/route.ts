// パスワードリセット実行 API（PRD 4.1.3）
import { NextRequest, NextResponse } from 'next/server';
import { resetPasswordSchema } from '@/features/password-reset';
import { resetPassword } from '@/features/password-reset/password-reset.service';

/** POST /api/password-reset/reset — パスワード変更 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    await resetPassword(parsed.data.token, parsed.data.password);

    return NextResponse.json({
      message: 'パスワードを変更しました。新しいパスワードでログインしてください。',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
