import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';

// GET /api/dashboard — ダッシュボード統計 + 直近スケジュール（PRD 5.2.3）
export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
  }

  try {
    const templeId = session.user.templeId;

    // 今日・明日の日付範囲
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayAfterTomorrow = new Date(todayStart);
    dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);

    // 今月の範囲（お布施統計用）
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const [
      parishionerCount,
      deceasedCount,
      upcomingSchedules,
      monthlyOfferingStats,
      monthlyUncollectedCount,
    ] = await Promise.all([
      prisma.parishioner.count({ where: { templeId } }),
      prisma.deceased.count({ where: { parishioner: { templeId } } }),
      // 今日・明日のスケジュール（アクティブのみ）
      prisma.schedule.findMany({
        where: {
          templeId,
          scheduledDate: { gte: todayStart, lt: dayAfterTomorrow },
          isActive: true,
        },
        include: {
          parishioner: { select: { id: true, familyName: true, givenName: true } },
          deceased: { select: { id: true, secularName: true } },
        },
        orderBy: { scheduledDate: 'asc' },
        take: 20,
      }),
      // 今月の受領済み統計
      prisma.offering.aggregate({
        where: {
          templeId,
          offeringDate: { gte: monthStart, lte: monthEnd },
          isCollected: true,
        },
        _count: true,
        _sum: { amount: true },
      }),
      // 今月の未受領件数
      prisma.offering.count({
        where: {
          templeId,
          offeringDate: { gte: monthStart, lte: monthEnd },
          isCollected: false,
        },
      }),
    ]);

    return NextResponse.json({
      parishionerCount,
      deceasedCount,
      upcomingSchedules: upcomingSchedules.map((s) => ({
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
        uncollectedCount: monthlyUncollectedCount,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
