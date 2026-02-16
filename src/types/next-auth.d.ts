// Auth.js 型拡張: セッション・JWTにカスタムフィールドを追加
import 'next-auth';
import 'next-auth/jwt';

declare module 'next-auth' {
  interface User {
    id: string;
    role: string;
    templeId: string;
  }
  interface Session {
    user: {
      id: string;
      role: string;
      templeId: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: string;
    templeId: string;
  }
}
