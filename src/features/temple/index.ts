// クライアントコンポーネントからも安全にインポートできるもののみ再エクスポート
// temple.service.ts はサーバー専用モジュール（prisma）に依存するため、
// サーバーサイドのコード（route.ts, Server Component）からのみ直接インポートする
export * from './temple.validation';
export * from './temple.types';
