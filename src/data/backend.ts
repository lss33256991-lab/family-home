export type Op =
  | { __op: 'union'; values: unknown[] }
  | { __op: 'remove'; values: unknown[] }
  | { __op: 'inc'; n: number }
  | { __op: 'delete' };

export const ops = {
  union: (...values: unknown[]): Op => ({ __op: 'union', values }),
  remove: (...values: unknown[]): Op => ({ __op: 'remove', values }),
  inc: (n: number): Op => ({ __op: 'inc', n }),
  del: (): Op => ({ __op: 'delete' }),
};

export function isOp(v: unknown): v is Op {
  return !!v && typeof v === 'object' && '__op' in (v as object);
}

export interface Query {
  where?: [string, '==', unknown];
  orderBy?: [string, 'asc' | 'desc'];
  limit?: number;
}

export interface AuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  provider: 'password' | 'google' | 'demo';
}

export interface AuthApi {
  onChange(cb: (u: AuthUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  google(): Promise<void>;
  reset(email: string): Promise<void>;
  sendVerify(): Promise<void>;
  reload(): Promise<AuthUser | null>;
  changePassword(current: string, next: string): Promise<void>;
  signOut(): Promise<void>;
}

/** 경로는 "컬렉션/문서ID" 형식 */
export interface Backend {
  mode: 'firebase' | 'demo';
  auth: AuthApi;
  subscribe<T>(col: string, q: Query | undefined, cb: (rows: T[]) => void, onError?: (e: Error) => void): () => void;
  subscribeDoc<T>(path: string, cb: (d: T | null) => void, onError?: (e: Error) => void): () => void;
  getDoc<T>(path: string): Promise<T | null>;
  add(col: string, data: object): Promise<string>;
  set(path: string, data: object): Promise<void>;
  update(path: string, patch: Record<string, unknown>): Promise<void>;
  remove(path: string): Promise<void>;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-email': '이메일 주소 형식이 올바르지 않아요.',
    'auth/missing-password': '비밀번호를 입력해 주세요.',
    'auth/weak-password': '비밀번호는 6자 이상으로 만들어 주세요.',
    'auth/email-already-in-use': '이미 가입된 이메일이에요. 로그인해 주세요.',
    'auth/invalid-credential': '이메일 또는 비밀번호가 맞지 않아요.',
    'auth/wrong-password': '비밀번호가 맞지 않아요.',
    'auth/user-not-found': '가입되지 않은 이메일이에요.',
    'auth/too-many-requests': '시도가 너무 많아요. 잠시 후 다시 해 주세요.',
    'auth/popup-closed-by-user': '로그인 창이 닫혔어요.',
    'auth/network-request-failed': '인터넷 연결을 확인해 주세요.',
    'auth/requires-recent-login': '보안을 위해 다시 로그인한 뒤 시도해 주세요.',
  };
  return map[code] ?? (e instanceof Error ? e.message : '문제가 생겼어요. 다시 시도해 주세요.');
}
