/**
 * 郵便番号から住所を検索するユーティリティ（zipcloud API使用）
 * https://zipcloud.ibsnet.co.jp/doc/api
 */

type ZipcloudResult = {
  address1: string; // 都道府県
  address2: string; // 市区町村
  address3: string; // 町域
};

type ZipcloudResponse = {
  status: number;
  message: string | null;
  results: ZipcloudResult[] | null;
};

/**
 * 郵便番号が実在するかチェックする（ZipCloud API使用）
 * @param postalCode ハイフンあり・なし両対応（例: "123-4567" or "1234567"）
 * @returns true=存在する, false=存在しない（形式不正含む）, null=API通信エラー（判定不能）
 */
export async function validatePostalCode(postalCode: string): Promise<boolean | null> {
  const cleaned = postalCode.replace(/[^0-9]/g, '');
  if (cleaned.length !== 7) return false;

  try {
    const res = await fetch(
      `https://zipcloud.ibsnet.co.jp/api/search?zipcode=${cleaned}`
    );
    if (!res.ok) return null;

    const data: ZipcloudResponse = await res.json();
    return data.results !== null && data.results.length > 0;
  } catch {
    return null;
  }
}

/**
 * 郵便番号から住所を検索する
 * @param postalCode ハイフンあり・なし両対応（例: "123-4567" or "1234567"）
 * @returns 住所文字列（都道府県+市区町村+町域）。見つからない場合は null
 */
export async function lookupAddress(postalCode: string): Promise<string | null> {
  // ハイフン除去・数字のみ抽出
  const cleaned = postalCode.replace(/[^0-9]/g, '');
  if (cleaned.length !== 7) return null;

  try {
    const res = await fetch(
      `https://zipcloud.ibsnet.co.jp/api/search?zipcode=${cleaned}`
    );
    if (!res.ok) return null;

    const data: ZipcloudResponse = await res.json();
    if (!data.results || data.results.length === 0) return null;

    const r = data.results[0];
    return `${r.address1}${r.address2}${r.address3}`;
  } catch {
    return null;
  }
}
