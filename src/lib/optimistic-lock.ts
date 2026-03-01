// 楽観的ロック — updatedAt ベースの競合検出

/**
 * 楽観的ロック用エラー
 * 他のユーザーがデータを更新した場合にスロー → API で 409 Conflict を返す
 */
export class OptimisticLockError extends Error {
  constructor() {
    super('他のユーザーがデータを更新しました。最新のデータを確認してください。');
    this.name = 'OptimisticLockError';
  }
}

/**
 * 楽観的ロックチェック
 * DB の updatedAt とクライアント送信の updatedAt を比較し、
 * 不一致なら OptimisticLockError をスロー
 */
export function assertNotStale(
  dbUpdatedAt: Date,
  clientUpdatedAt: string | Date,
): void {
  const dbTime = new Date(dbUpdatedAt).getTime();
  const clientTime = new Date(clientUpdatedAt).getTime();
  if (dbTime !== clientTime) {
    throw new OptimisticLockError();
  }
}
