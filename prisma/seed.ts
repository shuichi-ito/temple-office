// OfferingType シードデータ（PRD 4.6.1）
// 実行: npx prisma db seed

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const offeringTypes = [
  { name: '月参り（月忌）', code: 'gessanpo', displayOrder: 1 },
  { name: '法事（年回法要）', code: 'houji', displayOrder: 2 },
  { name: '初七日〜四十九日', code: 'shichinichi', displayOrder: 3 },
  { name: '百箇日', code: 'hyakkaichi', displayOrder: 4 },
  { name: '葬儀', code: 'sougi', displayOrder: 5 },
  { name: 'お盆', code: 'obon', displayOrder: 6 },
  { name: 'お彼岸', code: 'ohigan', displayOrder: 7 },
  { name: '寄付', code: 'kifu', displayOrder: 8 },
  { name: 'その他', code: 'sonota', displayOrder: 9 },
];

async function main() {
  console.log('OfferingType シードデータを投入中...');

  for (const type of offeringTypes) {
    await prisma.offeringType.upsert({
      where: { code: type.code },
      create: {
        ...type,
        isActive: true,
        createdBy: 'system',
        updatedBy: 'system',
      },
      update: {
        name: type.name,
        displayOrder: type.displayOrder,
        updatedBy: 'system',
      },
    });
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
