// Prismaクライアント シングルトン + 論理削除グローバルフィルタ（PRD 3.4）
// + AsyncLocalStorage によるトランザクション伝播
import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaClient } from '@prisma/client';

// deletedAt カラムを持つモデル（論理削除対象）
// 新モデル追加時に deletedAt を持たせる場合はここに追加する
const SOFT_DELETE_MODELS = new Set([
  'Temple',
  'Parishioner',
  'Deceased',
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
        async groupBy({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            args.where = { deletedAt: null, ...args.where };
          }
          return query(args);
        },
        async aggregate({ model, args, query }) {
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

// ────────────────────────────────────────────
// トランザクション伝播（AsyncLocalStorage）
// ────────────────────────────────────────────

/** トランザクションクライアントの型 */
export type TransactionClient = typeof prisma;

/** トランザクションクライアントを保持する AsyncLocalStorage */
const txStore = new AsyncLocalStorage<TransactionClient>();

/**
 * 現在のトランザクションクライアント、または通常の prisma を返す。
 * repository 関数では `prisma` の代わりに `getClient()` を使うことで、
 * withTransaction() 内から呼ばれた場合に自動的にトランザクションに参加する。
 */
export function getClient(): TransactionClient {
  return txStore.getStore() ?? prisma;
}

/**
 * fn 全体を1つのトランザクションで実行する。
 * fn 内で getClient() を使う関数はすべて同一トランザクションに参加する。
 *
 * ネスト対応: 既にトランザクション内で呼ばれた場合は、
 * 新しいトランザクションを開始せず既存の tx をそのまま使う。
 */
export async function withTransaction<T>(fn: () => Promise<T>): Promise<T> {
  // 既にトランザクション内にいる場合はネストしない
  const existingTx = txStore.getStore();
  if (existingTx) {
    return fn();
  }

  return prisma.$transaction(async (tx) => {
    return txStore.run(tx as unknown as TransactionClient, fn);
  });
}
