// カスタムログインAPI（アカウントロック判定付き）
// Auth.js の signIn はロック状態を区別できないため、
// 認証 + ロックアウト判定をこのAPIで行い、成功時のみ signIn を呼ぶ
import { NextRequest, NextResponse } from 'next/server';
import { validateBody, handleError } from '@/lib/api-utils';
import { loginSchema } from '@/features/auth';
import { attemptLogin } from '@/features/auth/auth.service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // バリデーション
    const validation = validateBody(body, loginSchema);
    if (!validation.ok) return validation.response;

    const { email, password } = validation.data;

    // ログイン試行（ロックアウト判定 + 失敗カウント付き）
    const result = await attemptLogin(email, password);

    switch (result.type) {
      case 'success':
        return NextResponse.json({ success: true });

      case 'locked':
        return NextResponse.json(
          {
            error: 'アカウントがロックされています。しばらく経ってから再度お試しください。',
            lockedUntil: result.lockedUntil.toISOString(),
          },
          { status: 423 },
        );

      case 'failed':
        return NextResponse.json(
          { error: 'メールアドレスまたはパスワードが正しくありません' },
          { status: 401 },
        );
    }
  } catch (error) {
    return handleError(error);
  }
}
