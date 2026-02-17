// パスワードリセット実行 API（PRD 4.1.3）
import { NextRequest, NextResponse } from 'next/server';
import { validateBody, handleError } from '@/lib/api-utils';
import { resetPasswordSchema } from '@/features/password-reset';
import { resetPassword } from '@/features/password-reset/password-reset.service';

/** POST /api/password-reset/reset — パスワード変更 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = validateBody(body, resetPasswordSchema);
    if (!validation.ok) return validation.response;

    await resetPassword(validation.data.token, validation.data.password);

    return NextResponse.json({
      message: 'パスワードを変更しました。新しいパスワードでログインしてください。',
    });
  } catch (error) {
    return handleError(error, undefined, 400);
  }
}
