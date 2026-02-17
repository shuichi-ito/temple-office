// Prismaクライアント シングルトン + 論理削除グローバルフィルタ（PRD 3.4）
import { PrismaClient } from '@prisma/client';

// deletedAt カラムを持つモデル（論理削除対象）
// 新モデル追加時に deletedAt を持たせる場合はここに追加する
const SOFT_DELETE_MODELS = new Set([
  'Temple',
  'Parishioner',
  'Deceased',
  'NenkaSettings',
  'ScheduleTemplate',
  'Schedule',
  'OfferingType',
  'Offering',
  'User',
]);

const prismaClientSingleton = () => {
  return new PrismaClient().$extends({
    query: {
      $allModels: {
        async findMany({ model, args, query }) {
          // 論理削除済みレコードを自動除外（対象モデルのみ）
          if (SOFT_DELETE_MODELS.has(model)) {
            args.where = { deletedAt: null, ...args.where };
          }
          return query(args);
        },
        async findFirst({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            args.where = { deletedAt: null, ...args.where };
          }
          return query(args);
        },
        async findUnique({ model, args, query }) {
          // findUnique は where に deletedAt を直接追加できないため、
          // クエリ結果を取得後にチェックする
          const result = await query(args);
          if (
            SOFT_DELETE_MODELS.has(model) &&
            result && 'deletedAt' in result && result.deletedAt !== null
          ) {
            return null;
          }
          return result;
        },
        async count({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            args.where = { deletedAt: null, ...args.where };
          }
          return query(args);
        },
      },
    },
  });
};

declare const globalThis: {
  prismaGlobal: ReturnType<typeof prismaClientSingleton>;
} & typeof global;

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma;

export default prisma;
