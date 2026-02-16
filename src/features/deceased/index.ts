// 故人管理 - public API（クライアントセーフなもののみ再エクスポート）
// ※ deceased.service はサーバー専用のため除外（直接 import する）
export * from './deceased.validation';
export * from './deceased.types';
