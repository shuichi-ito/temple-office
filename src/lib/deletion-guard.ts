// データ削除時の共通ガード関数
// お布施記録が紐づくエンティティの削除をブロックするパターンを共通化

/**
 * 関連するお布施記録がある場合に削除をブロックする共通ガード
 * 門徒・故人・お布施種別の削除時に使用
 *
 * @param countFn - 関連するお布施記録の件数を返す関数
 * @param suggestion - 削除の代替手段の案内メッセージ（例: '削除ではなく無効化をご利用ください'）
 * @throws お布施記録が1件以上ある場合にエラーをスロー
 */
export async function ensureNoRelatedOfferings(
  countFn: () => Promise<number>,
  suggestion?: string
): Promise<void> {
  const count = await countFn();
  if (count > 0) {
    const base = `お布施記録が${count}件あるため削除できません`;
    throw new Error(suggestion ? `${base}。${suggestion}` : base);
  }
}
