// 門徒管理 - DB操作（Prismaクエリのみ）
import { getClient } from '@/lib/prisma';
import type { ParishionerSearchParams } from './parishioner.types';

/**
 * 門徒一覧取得
 * - 自寺院の門徒 + isShared=true の門徒を取得
 * - 名前検索: ひらがな→kanaフィールド / 漢字→nameフィールド で部分一致
 * - 五十音順（familyNameKana → givenNameKana）でソート
 */
export async function findParishioners(params: ParishionerSearchParams) {
  // templeId一致 または isShared=true
  const templeCondition = {
    OR: [{ templeId: params.templeId }, { isShared: true }],
  };

  // 検索条件: 門徒名（ひらがな/漢字）+ 故人の俗名（ひらがな/漢字）で部分一致
  const searchCondition = params.search
    ? {
        OR: [
          { familyNameKana: { contains: params.search } },
          { givenNameKana: { contains: params.search } },
          { familyName: { contains: params.search } },
          { givenName: { contains: params.search } },
          // 故人の俗名でも検索（名前の一部やかな入力に対応）
          {
            deceased: {
              some: {
                OR: [
                  { secularName: { contains: params.search } },
                  { secularNameKana: { contains: params.search } },
                ],
              },
            },
          },
        ],
      }
    : undefined;

  // 無効な門徒を含めるかどうか（デフォルト: 有効のみ）
  const activeCondition = params.includeInactive ? undefined : { isActive: true };

  return getClient().parishioner.findMany({
    where: {
      AND: [templeCondition, ...(searchCondition ? [searchCondition] : []), ...(activeCondition ? [activeCondition] : [])],
    },
    orderBy: [{ familyNameKana: 'asc' }, { givenNameKana: 'asc' }],
  });
}

/** 門徒をIDで取得 */
export async function findParishionerById(id: string) {
  return getClient().parishioner.findUnique({
    where: { id },
  });
}

/** 門徒を作成 */
export async function createParishioner(data: {
  templeId: string;
  familyName: string;
  familyNameKana: string;
  givenName?: string;
  givenNameKana?: string;
  postalCode?: string;
  address: string;
  phoneNumber?: string;
  successorName?: string;
  successorPhone?: string;
  monthlyMemorialDay?: number | null;
  monthlyVisitEnabled?: boolean;
  isShared?: boolean;
  memo?: string;
  createdBy: string;
  updatedBy: string;
}) {
  return getClient().parishioner.create({ data });
}

/** 門徒を更新 */
export async function updateParishioner(
  id: string,
  data: {
    familyName?: string;
    familyNameKana?: string;
    givenName?: string;
    givenNameKana?: string;
    postalCode?: string;
    address?: string;
    phoneNumber?: string;
    successorName?: string;
    successorPhone?: string;
    monthlyMemorialDay?: number | null;
    monthlyVisitEnabled?: boolean;
    isShared?: boolean;
    isActive?: boolean;
    memo?: string;
    updatedBy: string;
  }
) {
  return getClient().parishioner.update({
    where: { id },
    data,
  });
}

/** 門徒を無効化（isActive = false。deletedAt はセットしない） */
export async function deactivateParishioner(id: string, updatedBy: string) {
  return getClient().parishioner.update({
    where: { id },
    data: { isActive: false, updatedBy },
  });
}

/** 門徒を有効化（isActive = true） */
export async function activateParishioner(id: string, updatedBy: string) {
  return getClient().parishioner.update({
    where: { id },
    data: { isActive: true, updatedBy },
  });
}

/**
 * 門徒に紐づく未完了スケジュール数をカウント（削除制約用）
 * 月参りは仮想化されているためDBに存在しない。
 * 非月参りのDBカウント + 有効な月参りテンプレートの存在チェックを組み合わせる。
 */
export async function countActiveSchedulesByParishioner(parishionerId: string) {
  const [nonMonthlyCount, monthlyTemplateCount] = await Promise.all([
    // 非月参りの未完了スケジュールをカウント
    getClient().schedule.count({
      where: {
        parishionerId,
        isCompleted: false,
        isActive: true,
        scheduleType: { not: 'monthly' },
      },
    }),
    // 有効な月参りテンプレートの存在チェック
    getClient().scheduleTemplate.count({
      where: {
        parishionerId,
        scheduleType: 'monthly',
        isActive: true,
        deletedAt: null,
        OR: [
          { effectiveUntil: null },
          { effectiveUntil: { gte: new Date() } },
        ],
      },
    }),
  ]);
  return nonMonthlyCount + monthlyTemplateCount;
}

/** 門徒に紐づく未受領記録数をカウント（削除制約用） */
export async function countUncollectedOfferingsByParishioner(parishionerId: string) {
  return getClient().offering.count({
    where: { parishionerId, isCollected: false },
  });
}

/** 門徒を論理削除（紐づくデータは連鎖削除しない: PRD 4.3.4） */
export async function softDeleteParishioner(id: string, deletedBy: string) {
  return getClient().parishioner.update({
    where: { id },
    data: { deletedAt: new Date(), deletedBy },
  });
}
