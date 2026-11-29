import type { Backend, AuthUser, Query } from './backend';
import { isOp, uid } from './backend';
import { buildSeed, DEMO_EMAILS } from './seed';

type Doc = Record<string, unknown> & { id: string };
type DB = Record<string, Record<string, Doc>>;

const KEY = 'family-demo-db-v1';
const USER_KEY = 'family-demo-user';
// 원본 사진(큰 용량)은 메모리에만 보관해 브라우저 저장 공간을 넘치지 않게 함
const NON_PERSISTED = new Set(['photoBlobs']);

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* 저장소 사용 불가 */
  }
  return buildSeed();
}

function setPath(obj: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) cur[parts[i]] = {};
    cur = cur[parts[i]] as Record<string, unknown>;
  }
  const last = parts[parts.length - 1];
  const prev = cur[last];
  if (isOp(value)) {
    if (value.__op === 'delete') delete cur[last];
    else if (value.__op === 'inc') cur[last] = (Number(prev) || 0) + value.n;
    else {
      const arr = Array.isArray(prev) ? [...prev] : [];
      const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
      if (value.__op === 'union') for (const v of value.values) { if (!arr.some((x) => same(x, v))) arr.push(v); }
      cur[last] = value.__op === 'union' ? arr : arr.filter((x) => !value.values.some((v) => same(x, v)));
    }
  } else cur[last] = value;
}

function get(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
}

export function createDemoBackend(): Backend {
  const db = load();
  const listeners = new Set<() => void>();
  let saveTimer: number | undefined;

  const persist = () => {
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      try {
        const copy: DB = {};
        for (const [k, v] of Object.entries(db)) if (!NON_PERSISTED.has(k)) copy[k] = v;
        localStorage.setItem(KEY, JSON.stringify(copy));
      } catch {
        /* 용량 초과 등: 메모리에서만 유지 */
      }
    }, 150);
  };
  const emit = () => {
    persist();
    // 비동기로 알려 실제 서버처럼 동작
    queueMicrotask(() => listeners.forEach((l) => l()));
  };

  const run = (col: string, q?: Query): Doc[] => {
    let rows = Object.values(db[col] ?? {}).map((d) => structuredClone(d));
    if (q?.where) rows = rows.filter((r) => get(r, q.where![0]) === q.where![2]);
    if (q?.orderBy) {
      const [f, dir] = q.orderBy;
      rows.sort((a, b) => {
        const x = get(a, f) as number, y = get(b, f) as number;
        return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'desc' ? -1 : 1);
      });
    }
    if (q?.limit) rows = rows.slice(0, q.limit);
    return rows;
  };

  // --- 데모 로그인 ---
  const authListeners = new Set<(u: AuthUser | null) => void>();
  const currentUser = (): AuthUser | null => {
    try {
      const email = localStorage.getItem(USER_KEY);
      if (email) return { uid: 'demo-' + email, email, emailVerified: true, provider: 'demo' };
    } catch {
      /* noop */
    }
    return memUser;
  };
  let memUser: AuthUser | null = null;
  const setUser = (email: string | null) => {
    memUser = email ? { uid: 'demo-' + email, email, emailVerified: true, provider: 'demo' } : null;
    try {
      if (email) localStorage.setItem(USER_KEY, email);
      else localStorage.removeItem(USER_KEY);
    } catch {
      /* noop */
    }
    authListeners.forEach((l) => l(currentUser()));
  };

  return {
    mode: 'demo',
    auth: {
      onChange(cb) {
        authListeners.add(cb);
        setTimeout(() => cb(currentUser()), 0);
        return () => authListeners.delete(cb);
      },
      signIn: async (email) => setUser(email.trim().toLowerCase() || DEMO_EMAILS.dad),
      signUp: async (email) => setUser(email.trim().toLowerCase()),
      google: async () => setUser(DEMO_EMAILS.dad),
      reset: async () => {},
      sendVerify: async () => {},
      reload: async () => currentUser(),
      changePassword: async () => {},
      signOut: async () => setUser(null),
    },
    subscribe(col, q, cb) {
      let last = '';
      const fire = () => {
        const rows = run(col, q);
        const s = JSON.stringify(rows);
        if (s !== last) {
          last = s;
          cb(rows as never);
        }
      };
      listeners.add(fire);
      setTimeout(fire, 0);
      return () => listeners.delete(fire);
    },
    subscribeDoc(path, cb) {
      const [c, id] = path.split('/');
      let last = '';
      const fire = () => {
        const d = db[c]?.[id] ?? null;
        const s = JSON.stringify(d);
        if (s !== last) {
          last = s;
          cb(d ? (structuredClone(d) as never) : null);
        }
      };
      listeners.add(fire);
      setTimeout(fire, 0);
      return () => listeners.delete(fire);
    },
    async getDoc(path) {
      const [c, id] = path.split('/');
      const d = db[c]?.[id];
      return d ? (structuredClone(d) as never) : null;
    },
    async add(col, data) {
      const id = uid();
      db[col] = db[col] ?? {};
      db[col][id] = { ...structuredClone(data), id } as Doc;
      emit();
      return id;
    },
    async set(path, data) {
      const [c, id] = path.split('/');
      db[c] = db[c] ?? {};
      db[c][id] = { ...structuredClone(data), id } as Doc;
      emit();
    },
    async update(path, patch) {
      const [c, id] = path.split('/');
      const d = db[c]?.[id];
      if (!d) throw new Error('문서를 찾을 수 없어요');
      for (const [k, v] of Object.entries(patch)) if (v !== undefined) setPath(d, k, v);
      emit();
    },
    async remove(path) {
      const [c, id] = path.split('/');
      if (db[c]) delete db[c][id];
      emit();
    },
  };
}

export function resetDemo() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
  location.reload();
}
