/**
 * Googleマップ検索URL生成ユーティリティ
 *
 * Maps JavaScript API は使用しない（APIキー不要）。
 * 検索用URLを生成し、別タブで開くのみ。
 */

const MAPS_SEARCH_BASE = 'https://www.google.com/maps/search/?api=1&query=';

/**
 * 住所からGoogleマップ検索URLを生成（門徒・寺院用）
 * @returns GoogleマップURL。住所が空の場合は null
 */
export function getAddressMapUrl(
  address: string | null | undefined,
): string | null {
  const trimmed = address?.trim();
  if (!trimmed) return null;
  return `${MAPS_SEARCH_BASE}${encodeURIComponent(trimmed)}`;
}

/**
 * 故人の墓の場所からGoogleマップ検索URLを生成
 *
 * PRD 4.4.3 の優先順位:
 * 1. 住所+霊園名の両方 → 「住所 霊園名」で検索
 * 2. 住所のみ → 住所で検索
 * 3. 霊園名のみ → 霊園名で検索
 * 4. 両方とも空 → null（ボタン非表示）
 */
export function getGraveMapUrl(
  graveAddress: string | null | undefined,
  graveCemeteryName: string | null | undefined,
): string | null {
  const address = graveAddress?.trim();
  const cemetery = graveCemeteryName?.trim();

  if (address && cemetery) {
    return `${MAPS_SEARCH_BASE}${encodeURIComponent(`${address} ${cemetery}`)}`;
  }
  if (address) {
    return `${MAPS_SEARCH_BASE}${encodeURIComponent(address)}`;
  }
  if (cemetery) {
    return `${MAPS_SEARCH_BASE}${encodeURIComponent(cemetery)}`;
  }
  return null;
}
