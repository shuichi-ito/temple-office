// 寺院管理 - 型定義・DTO

/** 寺院の種別 */
export type TempleType = 'temple' | 'personal';

/** 寺院登録入力 */
export type CreateTempleInput = {
  name: string;
  nameKana: string;
  type: TempleType;
  fiscalYearStartMonth: number;
  postalCode?: string;
  address?: string;
  phoneNumber?: string;
  memo?: string;
};

/** 寺院更新入力（全フィールド任意） */
export type UpdateTempleInput = Partial<CreateTempleInput>;

/** 寺院一覧レスポンスの1件 */
export type TempleListItem = {
  id: string;
  name: string;
  nameKana: string;
  type: string;
  postalCode: string | null;
  address: string | null;
  phoneNumber: string | null;
  fiscalYearStartMonth: number;
  memo: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** 寺院一覧検索パラメータ */
export type TempleSearchParams = {
  search?: string;
};
