// お布施集計 CSV出力 API（PRD 4.6.5）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { offeringStatsSchema } from '@/features/offering';
import { canViewOffering } from '@/lib/role';
import {
  getOfferingStats,
} from '@/features/offering/offering.service';

/** GET /api/offering/stats/csv — 種別別集計結果をCSVダウンロード */
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(canViewOffering);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { searchParams } = new URL(request.url);
    const validation = validateBody({
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      parishionerId: searchParams.get('parishionerId') ?? undefined,
    }, offeringStatsSchema);
    if (!validation.ok) return validation.response;

    const stats = await getOfferingStats({
      templeId: session.user.templeId,
      from: new Date(validation.data.from),
      to: new Date(validation.data.to),
      parishionerId: validation.data.parishionerId,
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

    const filename = `お布施集計_${validation.data.from}_${validation.data.to}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

/** CSVフィールドのエスケープ（カンマ・改行・ダブルクォートを含む場合） */
function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
