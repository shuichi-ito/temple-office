// メール送信ユーティリティ（Resend）
// パスワードリセット・バックアップ送信で使用
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

/** 通常メール送信 */
export async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  const { data, error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || 'noreply@resend.dev',
    to,
    subject,
    html,
  });

  if (error) {
    console.error('メール送信エラー:', error);
    throw new Error('メール送信に失敗しました');
  }

  return data;
}

/** 添付ファイル付きメール送信（バックアップ用） */
export async function sendEmailWithAttachment({
  to,
  subject,
  html,
  attachments,
}: {
  to: string | string[];
  subject: string;
  html: string;
  attachments: { filename: string; content: Buffer }[];
}) {
  const { data, error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || 'noreply@resend.dev',
    to,
    subject,
    html,
    attachments,
  });

  if (error) {
    console.error('メール送信エラー:', error);
    throw new Error('メール送信に失敗しました');
  }

  return data;
}
