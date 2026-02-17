// パスワードリセット申請 API（PRD 4.1.3）
import { NextRequest, NextResponse } from 'next/server';
import { validateBody } from '@/lib/api-utils';
import { requestResetSchema } from '@/features/password-reset';
import { requestPasswordReset } from '@/features/password-reset/password-reset.service';

/** POST /api/password-reset/request — リセット申請 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = validateBody(body, requestResetSchema);
    if (!validation.ok) return validation.response;

    await requestPasswordReset(validation.data.email);

    // メールアドレスの存在に関わらず同じレスポンスを返す（情報漏洩防止）
    return NextResponse.json({
      message: 'メールアドレスが登録されている場合、リセット用メールを送信しました',
    });
  } catch (error) {
    console.error('パスワードリセット申請エラー:', error);
    return NextResponse.json(
      { message: 'メールアドレスが登録されている場合、リセット用メールを送信しました' },
      { status: 200 }
    );
  }
}
