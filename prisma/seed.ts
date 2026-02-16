// OfferingType シードデータ（PRD 4.6.1）
// 実行: npx prisma db seed

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const offeringTypes = [
  { name: '月参り（月忌）', displayOrder: 1 },
  { name: '法事（年回法要）', displayOrder: 2 },
  { name: '初七日〜四十九日', displayOrder: 3 },
  { name: '百箇日', displayOrder: 4 },
  { name: '葬儀', displayOrder: 5 },
  { name: 'お盆', displayOrder: 6 },
  { name: 'お彼岸', displayOrder: 7 },
  { name: '寄付', displayOrder: 8 },
  { name: 'その他', displayOrder: 9 },
];

async function main() {
  console.log('OfferingType シードデータを投入中...');

  for (const type of offeringTypes) {
    const existing = await prisma.offeringType.findFirst({
      where: { name: type.name },
    });

    if (existing) {
      await prisma.offeringType.update({
        where: { id: existing.id },
        data: {
          displayOrder: type.displayOrder,
          updatedBy: 'system',
        },
      });
    } else {
      await prisma.offeringType.create({
        data: {
          ...type,
          isActive: true,
          createdBy: 'system',
          updatedBy: 'system',
        },
      });
    }
  }

  console.log(`${offeringTypes.length} 件の OfferingType を登録/更新しました`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
