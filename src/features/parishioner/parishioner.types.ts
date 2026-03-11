// 門徒管理 - 型定義・DTO

/** 門徒登録入力 */
export type CreateParishionerInput = {
  familyName: string;
  familyNameKana: string;
  givenName?: string;
  givenNameKana?: string;
  postalCode?: string;
  address: string;
  phoneNumber?: string;
  successorName?: string;
  successorPhone?: string;
  monthlyMemorialDay?: number | null;
  monthlyVisitEnabled?: boolean;
  isShared?: boolean;
  memo?: string;
};

/** 門徒更新入力（全フィールド任意） */
export type UpdateParishionerInput = Partial<CreateParishionerInput>;

/** 門徒一覧レスポンスの1件 */
export type ParishionerListItem = {
  id: string;
  familyName: string;
  familyNameKana: string;
  givenName: string | null;
  givenNameKana: string | null;
  address: string;
  phoneNumber: string | null;
  monthlyMemorialDay: number | null;
  monthlyVisitEnabled: boolean;
  isShared: boolean;
  isActive: boolean;
};

/** 門徒詳細レスポンス */
export type ParishionerDetail = {
  id: string;
  templeId: string;
  familyName: string;
  familyNameKana: string;
  givenName: string | null;
  givenNameKana: string | null;
  postalCode: string | null;
  address: string;
  phoneNumber: string | null;
  successorName: string | null;
  successorPhone: string | null;
  monthlyMemorialDay: number | null;
  monthlyVisitEnabled: boolean;
  isShared: boolean;
  isActive: boolean;
  memo: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** 門徒一覧検索パラメータ */
export type ParishionerSearchParams = {
  search?: string;
  templeId: string;
  includeInactive?: boolean;
};
