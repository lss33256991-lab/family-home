import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AuthUser, Backend, Query } from './backend';
import type { FamilyConfig, Member, MemberId } from './types';
import { MEMBER_IDS } from './types';
import { getBackend } from '../lib/backend';

export type Phase = 'loading' | 'signedOut' | 'verify' | 'setup' | 'notFamily' | 'onboarding' | 'ready';

interface Ctx {
  backend: Backend;
  user: AuthUser | null;
  family: FamilyConfig | null;
  me: Member | null;
  members: Member[];
  member: (id: MemberId) => Member;
  phase: Phase;
  refreshUser: () => Promise<void>;
}

const FamilyCtx = createContext<Ctx | null>(null);

export function useFamily(): Ctx {
  const c = useContext(FamilyCtx);
  if (!c) throw new Error('FamilyProvider 밖에서 호출됨');
  return c;
}

export function FamilyProvider({ children }: { children: ReactNode }) {
  const [backend, setBackend] = useState<Backend | null>(null);
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [family, setFamily] = useState<FamilyConfig | null | undefined>(undefined);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    getBackend().then(setBackend);
  }, []);

  useEffect(() => {
    if (!backend) return;
    return backend.auth.onChange((u) => setUser(u));
  }, [backend]);

  const verified = !!user && (user.emailVerified || user.provider !== 'password');

  useEffect(() => {
    if (!backend || !user || !verified) {
      setFamily(undefined);
      return;
    }
    setDenied(false);
    return backend.subscribeDoc<FamilyConfig>(
      'config/family',
      (f) => setFamily(f),
      () => setDenied(true),
    );
  }, [backend, user, verified]);

  const value = useMemo<Ctx | null>(() => {
    if (!backend) return null;
    let phase: Phase = 'loading';
    let me: Member | null = null;
    if (user === null) phase = 'signedOut';
    else if (user && !verified) phase = 'verify';
    else if (user && denied) phase = 'notFamily';
    else if (user && family === null) phase = 'setup';
    else if (user && family) {
      if (!family.emails.map((e) => e.toLowerCase()).includes(user.email)) phase = 'notFamily';
      else {
        me = MEMBER_IDS.map((id) => family.members[id]).find((m) => m?.email?.toLowerCase() === user.email) ?? null;
        phase = me ? 'ready' : 'onboarding';
      }
    }
    const members = family ? MEMBER_IDS.map((id) => family.members[id]) : [];
    const member = (id: MemberId) => family?.members[id] ?? { id, name: id, emoji: '🙂', color: '#999' };
    return {
      backend,
      user: user ?? null,
      family: family ?? null,
      me,
      members,
      member,
      phase,
      refreshUser: async () => {
        const u = await backend.auth.reload();
        setUser(u ? { ...u } : null);
      },
    };
  }, [backend, user, family, denied, verified]);

  if (!value) return <Splash />;
  return <FamilyCtx.Provider value={value}>{children}</FamilyCtx.Provider>;
}

export function Splash() {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-bg">
      <div className="flex flex-col items-center gap-3 text-sub">
        <div className="animate-bounce text-5xl">🏡</div>
        <div className="text-sm">우리집 여는 중…</div>
      </div>
    </div>
  );
}

/** 실시간 컬렉션 구독 */
export function useCollection<T>(col: string, q?: Query, enabled = true): { rows: T[]; loading: boolean } {
  const { backend } = useFamily();
  const [state, setState] = useState<{ rows: T[]; loading: boolean }>({ rows: [], loading: true });
  const key = JSON.stringify(q ?? {});
  useEffect(() => {
    if (!enabled) return;
    setState((s) => ({ ...s, loading: true }));
    return backend.subscribe<T>(col, q, (rows) => setState({ rows, loading: false }), () => setState({ rows: [], loading: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend, col, key, enabled]);
  return state;
}

export function useDoc<T>(path: string | null): T | null {
  const { backend } = useFamily();
  const [d, setD] = useState<T | null>(null);
  useEffect(() => {
    if (!path) return;
    return backend.subscribeDoc<T>(path, setD);
  }, [backend, path]);
  return d;
}

/** 간단 토스트 */
type ToastFn = (msg: string) => void;
let toastImpl: ToastFn = () => {};
export const toast: ToastFn = (m) => toastImpl(m);

export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number>();
  useEffect(() => {
    toastImpl = (m) => {
      setMsg(m);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMsg(null), 2400);
    };
  }, []);
  if (!msg) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[100] flex justify-center px-4 md:bottom-8">
      <div className="animate-pop rounded-full bg-ink px-5 py-3 text-sm font-medium text-bg shadow-pop">{msg}</div>
    </div>
  );
}
