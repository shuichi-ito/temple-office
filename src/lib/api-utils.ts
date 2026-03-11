// route.ts 共通ヘルパー（認証・バリデーション・エラーハンドリング）
import { NextResponse } from 'next/server';
import type { Session } from 'next-auth';
import { auth } from '@/lib/auth';
import type { ZodType, output as ZodOutput } from 'zod';
import { getClient } from '@/lib/prisma';
import { getDefaultPermissions, type PermissionChecker } from '@/lib/role';

// ────────────────────────────────────────────
// 型定義
// ────────────────────────────────────────────

/** 認証結果の判別共用体 */
export type AuthResult =
  | { ok: true; session: Session }
  | { ok: false; response: NextResponse };

/** バリデーション結果の判別共用体 */
export type ValidateResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/** エラーステータスマッピング: [キーワード, HTTPステータス] */
export type ErrorStatusMapping = ReadonlyArray<readonly [keyword: string, status: number]>;

// ────────────────────────────────────────────
// requireAuth — 認証 + ロール権限 + カスタム権限チェック
// ────────────────────────────────────────────

/**
 * セッションを取得し、未認証なら 401 を返す。
 * permissionFn を渡すと以下の2段階チェックを行い、失敗時は 403 を返す:
 *   1. ロールベース: PERMISSION_MAP によるロール判定
 *   2. カスタム権限: UserPermission テーブルの個別フラグ判定
 */
export async function requireAuth(
  permissionFn?: PermissionChecker
): Promise<AuthResult> {
  const session = await auth();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: '認証が必要です' }, { status: 401 }),
    };
  }

  // 無効化されたアカウントのセッションを拒否（ログイン済みでも操作不可にする）
  const user = await getClient().user.findFirst({
    where: { id: session.user.id },
    select: { isActive: true },
  });
  if (!user || !user.isActive) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'アカウントが無効化されています' },
        { status: 401 },
      ),
    };
  }

  if (permissionFn) {
    // 1. ロールベースチェック
    if (!permissionFn(session.user.role)) {
      return {
        ok: false,
        response: NextResponse.json({ error: '権限がありません' }, { status: 403 }),
      };
    }

    // 2. カスタム権限チェック（UserPermission テーブル）
    // ロールのデフォルトが true の権限はカスタムで制限不可（ロールの最低保証）
    // ロールのデフォルトが false の権限はカスタムで true にすれば拡張可能
    const { permissionKey } = permissionFn;
    if (permissionKey) {
      const roleDefaults = getDefaultPermissions(session.user.role);
      const roleDefault = roleDefaults[permissionKey];

      if (roleDefault) {
        // ロールが保証する権限 → カスタム権限に関わらず許可
      } else {
        // ロールのデフォルトでは不許可 → カスタムで明示的に true の場合のみ許可
        const userPermission = await getClient().userPermission.findUnique({
          where: { userId: session.user.id },
        });
        if (
          !userPermission ||
          (userPermission as Record<string, unknown>)[permissionKey] !== true
        ) {
          return {
            ok: false,
            response: NextResponse.json({ error: '権限がありません' }, { status: 403 }),
          };
        }
      }
    }
  }

  return { ok: true, session };
}

// ────────────────────────────────────────────
// validateBody — Zod バリデーション
// ────────────────────────────────────────────

/**
 * データを Zod スキーマでバリデーションする。
 * 失敗時は 400 レスポンス（issues の path/message 配列）を返す。
 */
export function validateBody<T extends ZodType>(
  body: unknown,
  schema: T,
): ValidateResult<ZodOutput<T>> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 },
      ),
    };
  }
  return { ok: true, data: parsed.data as ZodOutput<T> };
}

// ────────────────────────────────────────────
// handleError — catch ブロック用エラーレスポンス
// ────────────────────────────────────────────

/**
 * catch ブロックでエラーメッセージから HTTP ステータスを決定し NextResponse を返す。
 *
 * mapping を渡すと、先頭から順に includes() で照合し最初にマッチしたステータスを使う。
 * どれにもマッチしなければ defaultStatus（デフォルト 500）を返す。
 */
export function handleError(
  error: unknown,
  mapping?: ErrorStatusMapping,
  defaultStatus: number = 500,
): NextResponse {
  const message =
    error instanceof Error ? error.message : 'サーバーエラーが発生しました';

  let status = defaultStatus;
  if (mapping) {
    for (const [keyword, s] of mapping) {
      if (message.includes(keyword)) {
        status = s;
        break;
      }
    }
  }

  return NextResponse.json({ error: message }, { status });
}
