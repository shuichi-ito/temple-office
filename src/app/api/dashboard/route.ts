import { NextResponse } from 'next/server';
import { requireAuth, handleError } from '@/lib/api-utils';
import { getJSTTodayStart, getJSTMonthStart, getJSTMonthEnd } from '@/lib/date-utils';
import { getClient } from '@/lib/prisma';
import { getSchedules } from '@/features/schedule/schedule.service';

// GET /api/dashboard — ダッシュボード統計 + 直近スケジュール（PRD 5.2.3）
export async function GET() {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const templeId = session.user.templeId;

    const now = new Date();

    // 今日・明日の日付範囲（JST基準）
    const todayStart = getJSTTodayStart(now);
    const dayAfterTomorrow = new Date(todayStart.getTime() + 2 * 24 * 60 * 60 * 1000);

    // 今月の範囲（お布施統計用、JST基準）
    const monthStart = getJSTMonthStart(now);
    const monthEnd = getJSTMonthEnd(now);

    // 先月の範囲（JST基準）
    const lastMonthNow = new Date(now);
    lastMonthNow.setMonth(lastMonthNow.getMonth() - 1);
    const lastMonthStart = getJSTMonthStart(lastMonthNow);
    const lastMonthEnd = getJSTMonthEnd(lastMonthNow);

    const [
      parishionerCount,
      upcomingSchedules,
      monthlyOfferingStats,
      lastMonthOfferingStats,
      monthlyUncollectedCount,
    ] = await Promise.all([
      getClient().parishioner.count({
        where: { OR: [{ templeId }, { isShared: true }] },
      }),
      // 今日・明日のスケジュール（アクティブのみ、仮想月参りを含む）
      getSchedules({
        templeId,
        from: todayStart,
        to: new Date(dayAfterTomorrow.getTime() - 1), // dayAfterTomorrow の直前まで
        isActive: true,
      }),
      // 今月の受領済み統計（aggregate は $extends の論理削除フィルタ対象外のため明示的に指定）
      getClient().offering.aggregate({
        where: {
          templeId,
          offeringDate: { gte: monthStart, lte: monthEnd },
          isCollected: true,
          deletedAt: null,
        },
        _count: true,
        _sum: { amount: true },
      }),
      // 先月の受領済み統計
      getClient().offering.aggregate({
        where: {
          templeId,
          offeringDate: { gte: lastMonthStart, lte: lastMonthEnd },
          isCollected: true,
          deletedAt: null,
        },
        _count: true,
        _sum: { amount: true },
      }),
      // 直近30日間の未受領件数
      getClient().offering.count({
        where: {
          templeId,
          offeringDate: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) },
          isCollected: false,
        },
      }),
    ]);

    return NextResponse.json({
      parishionerCount,
      upcomingSchedules: upcomingSchedules.slice(0, 20).map((s) => ({
        id: s.id,
        scheduledDate: s.scheduledDate,
        label: s.label,
        scheduleType: s.scheduleType,
        isCompleted: s.isCompleted,
        parishioner: s.parishioner,
        deceased: s.deceased,
      })),
      offeringStats: {
        collectedCount: monthlyOfferingStats._count,
        collectedAmount: monthlyOfferingStats._sum.amount ?? 0,
        lastMonthCollectedCount: lastMonthOfferingStats._count,
        lastMonthCollectedAmount: lastMonthOfferingStats._sum.amount ?? 0,
        uncollectedCount: monthlyUncollectedCount,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
