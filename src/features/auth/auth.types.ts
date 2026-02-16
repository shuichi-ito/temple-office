// 認証 - 型定義・DTO

/** 初期セットアップ入力 */
export type SetupInput = {
  // セットアップコード
  setupCode: string;
  // オーナー情報
  email: string;
  password: string;
  passwordConfirm: string;
  name: string;
  nameKana: string;
  // 寺院情報
  templeName: string;
  templeNameKana: string;
  templeType: 'temple' | 'personal';
  fiscalYearStartMonth: number;
  postalCode?: string;
  address?: string;
  phoneNumber?: string;
};

/** ログイン入力 */
export type LoginInput = {
  email: string;
  password: string;
};

/** セットアップ結果 */
export type SetupResult = {
  userId: string;
  templeId: string;
};
