// お布施集計 CSV出力 API（PRD 4.6.5）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { offeringStatsSchema } from '@/features/offering';
import {
  canViewOffering,
  getOfferingStats,
} from '@/features/offering/offering.service';

/** GET /api/offering/stats/csv — 種別別集計結果をCSVダウンロード */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewOffering(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = offeringStatsSchema.safeParse({
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      parishionerId: searchParams.get('parishionerId') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const stats = await getOfferingStats({
      templeId: session.user.templeId,
      from: new Date(parsed.data.from),
      to: new Date(parsed.data.to),
      parishionerId: parsed.data.parishionerId,
    });

    // CSV生成（BOM付きUTF-8）
    const BOM = '\uFEFF';
    const header = '種別,件数,合計金額,平均金額';
    const rows = stats.byType.map(
      (t) => `${escapeCsvField(t.name)},${t.count},${t.totalAmount},${t.averageAmount}`
    );
    // 合計行
    rows.push(
      `合計,${stats.summary.count},${stats.summary.totalAmount},${stats.summary.averageAmount}`
    );

    const csv = BOM + [header, ...rows].join('\r\n') + '\r\n';

    const filename = `お布施集計_${parsed.data.from}_${parsed.data.to}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** CSVフィールドのエスケープ（カンマ・改行・ダブルクォートを含む場合） */
function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
