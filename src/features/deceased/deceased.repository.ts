// 故人管理 - DB操作（Prismaクエリのみ）
import { getClient, withTransaction } from '@/lib/prisma';

/** 門徒に紐づく故人一覧取得（命日順） */
export async function findDeceasedByParishionerId(parishionerId: string) {
  return getClient().deceased.findMany({
    where: { parishionerId },
    orderBy: { deathDate: 'asc' },
  });
}

/** 故人をIDで取得 */
export async function findDeceasedById(id: string) {
  return getClient().deceased.findFirst({
    where: { id },
  });
}

/** 故人を作成 */
export async function createDeceased(data: {
  parishionerId: string;
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  relationship?: string | null;
  deathDate: Date;
  gender: string;
  birthDate?: Date;
  gravePostalCode?: string;
  graveAddress?: string;
  graveCemeteryName?: string;
  performShonichi?: boolean;
  performFutananoka?: boolean;
  performMinanoka?: boolean;
  performYonanoka?: boolean;
  performItsunanoka?: boolean;
  performMunanoka?: boolean;
  performNanananoka?: boolean;
  performHyakkaichi?: boolean;
  nenka1st?: boolean;
  nenka3rd?: boolean;
  nenka7th?: boolean;
  nenka13th?: boolean;
  nenka17th?: boolean;
  nenka23rd?: boolean;
  nenka27th?: boolean;
  nenka33rd?: boolean;
  nenka50th?: boolean;
  memo?: string;
  createdBy: string;
  updatedBy: string;
}) {
  return getClient().deceased.create({
    data,
  });
}

/** 故人を更新 */
export async function updateDeceased(
  id: string,
  data: {
    secularName?: string;
    secularNameKana?: string;
    buddhistName?: string;
    relationship?: string | null;
    deathDate?: Date;
    gender?: string;
    birthDate?: Date;
    gravePostalCode?: string;
    graveAddress?: string;
    graveCemeteryName?: string;
    performShonichi?: boolean;
    performFutananoka?: boolean;
    performMinanoka?: boolean;
    performYonanoka?: boolean;
    performItsunanoka?: boolean;
    performMunanoka?: boolean;
    performNanananoka?: boolean;
    performHyakkaichi?: boolean;
    nenka1st?: boolean;
    nenka3rd?: boolean;
    nenka7th?: boolean;
    nenka13th?: boolean;
    nenka17th?: boolean;
    nenka23rd?: boolean;
    nenka27th?: boolean;
    nenka33rd?: boolean;
    nenka50th?: boolean;
    memo?: string;
    updatedBy: string;
  }
) {
  return getClient().deceased.update({
    where: { id },
    data,
  });
}

/** 故人を無効化（isActive = false。deletedAt はセットしない） */
export async function deactivateDeceased(id: string, updatedBy: string) {
  return getClient().deceased.update({
    where: { id },
    data: { isActive: false, updatedBy },
  });
}

/** 故人を有効化（isActive = true） */
export async function activateDeceased(id: string, updatedBy: string) {
  return getClient().deceased.update({
    where: { id },
    data: { isActive: true, updatedBy },
  });
}

/**
 * 故人を論理削除（PRD 4.4.4）
 * ScheduleTemplate・未完了Schedule も連鎖して論理削除
 * トランザクションで同時に実行
 */
export async function softDeleteDeceased(id: string, deletedBy: string) {
  const now = new Date();

  return withTransaction(async () => {
    const client = getClient();

    // ScheduleTemplate の論理削除（七日法要・百箇日・年回のテンプレート）
    await client.scheduleTemplate.updateMany({
      where: { deceasedId: id, deletedAt: null },
      data: { deletedAt: now, deletedBy },
    });
    // 未完了 Schedule の論理削除（完了済みは保持）
    await client.schedule.updateMany({
      where: { deceasedId: id, isCompleted: false, deletedAt: null },
      data: { deletedAt: now, deletedBy },
    });
    // Deceased の論理削除
    await client.deceased.update({
      where: { id },
      data: { deletedAt: now, deletedBy },
    });
  });
}
