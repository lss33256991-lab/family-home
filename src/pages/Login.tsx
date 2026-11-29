import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useFamily } from '../data/store';
import { authErrorMessage } from '../data/backend';
import { isDemo } from '../lib/backend';
import { DEMO_EMAILS, DEFAULT_MEMBERS } from '../data/seed';
import { cx } from '../components/ui';

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-[100dvh] place-items-center overflow-hidden bg-bg px-5 py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-brand/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-sky-300/25 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 left-10 h-40 w-40 rounded-full bg-emerald-300/25 blur-3xl" />
      <div className="relative w-full max-w-[420px]">{children}</div>
    </div>
  );
}

export function Brand() {
  return (
    <div className="mb-8 text-center">
      <div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-[28px] bg-brand text-5xl shadow-[0_16px_40px_-12px_rgb(var(--brand)/0.8)]">🏡</div>
      <h1 className="text-3xl font-extrabold tracking-tight">우리집</h1>
      <p className="mt-1.5 text-sub">아빠 · 엄마 · 아들의 작은 공간</p>
      <div className="mt-4 flex justify-center gap-2 text-2xl">
        <span>🐻</span><span>🐰</span><span>🦖</span>
      </div>
    </div>
  );
}

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

export default function Login() {
  const { backend } = useFamily();
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setInfo('');
    if (mode === 'up' && pw !== pw2) return setErr('비밀번호가 서로 달라요.');
    setBusy(true);
    try {
      if (mode === 'in') await backend.auth.signIn(email, pw);
      else if (mode === 'up') await backend.auth.signUp(email, pw);
      else {
        await backend.auth.reset(email);
        setInfo('비밀번호 재설정 메일을 보냈어요. 메일함(스팸함 포함)을 확인해 주세요.');
      }
    } catch (e) {
      setErr(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setErr('');
    try {
      await backend.auth.google();
    } catch (e) {
      setErr(authErrorMessage(e));
    }
  };

  return (
    <AuthShell>
      <Brand />
      <div className="card p-6">
        {isDemo && (
          <div className="mb-5">
            <div className="mb-2 text-center text-sm font-semibold text-sub">데모 모드 · 누구로 둘러볼까요?</div>
            <div className="grid grid-cols-3 gap-2">
              {(['dad', 'mom', 'son'] as const).map((id) => (
                <button key={id} onClick={() => backend.auth.signIn(DEMO_EMAILS[id], 'demo')} className="flex flex-col items-center gap-1 rounded-2xl border border-line py-3 transition hover:border-brand active:scale-95">
                  <span className="text-3xl">{DEFAULT_MEMBERS[id].emoji}</span>
                  <span className="text-sm font-bold">{DEFAULT_MEMBERS[id].name}</span>
                </button>
              ))}
            </div>
            <div className="my-5 flex items-center gap-3 text-xs text-sub"><div className="h-px flex-1 bg-line" />또는<div className="h-px flex-1 bg-line" /></div>
          </div>
        )}

        {mode !== 'reset' && (
          <div className="mb-5 grid grid-cols-2 rounded-2xl bg-soft p-1">
            {(['in', 'up'] as const).map((m) => (
              <button key={m} onClick={() => { setMode(m); setErr(''); }} className={cx('rounded-xl py-2 text-sm font-bold transition', mode === m ? 'bg-card shadow-card' : 'text-sub')}>
                {m === 'in' ? '로그인' : '처음이에요 (가입)'}
              </button>
            ))}
          </div>
        )}
        {mode === 'reset' && <div className="mb-4 text-lg font-bold">비밀번호 찾기</div>}

        <form onSubmit={submit} className="space-y-3">
          <div className="relative">
            <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-sub" />
            <input className="input pl-11" type="email" autoComplete="email" inputMode="email" placeholder="이메일 (네이버·다음·구글 등 모두 가능)" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {mode !== 'reset' && (
            <div className="relative">
              <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-sub" />
              <input className="input pl-11 pr-11" type={show ? 'text' : 'password'} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} placeholder="비밀번호 (6자 이상)" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={6} />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-sub" aria-label="비밀번호 보기">
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          )}
          {mode === 'up' && (
            <div className="relative">
              <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-sub" />
              <input className="input pl-11" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="비밀번호 한 번 더" value={pw2} onChange={(e) => setPw2(e.target.value)} required minLength={6} />
            </div>
          )}
          {err && <div className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400">{err}</div>}
          {info && <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">{info}</div>}
          <button className="btn-primary w-full py-3.5" disabled={busy}>
            {busy ? '잠시만요…' : mode === 'in' ? '들어가기' : mode === 'up' ? '가입하고 인증 메일 받기' : '재설정 메일 보내기'}
          </button>
        </form>

        {mode === 'in' && (
          <button onClick={() => { setMode('reset'); setErr(''); }} className="mt-3 w-full text-center text-sm text-sub underline-offset-2 hover:underline">
            비밀번호를 잊었어요
          </button>
        )}
        {mode === 'reset' && (
          <button onClick={() => { setMode('in'); setInfo(''); }} className="mt-3 w-full text-center text-sm text-sub">
            ← 로그인으로 돌아가기
          </button>
        )}

        <div className="my-5 flex items-center gap-3 text-xs text-sub"><div className="h-px flex-1 bg-line" />간편 로그인<div className="h-px flex-1 bg-line" /></div>
        <button onClick={google} className="btn w-full border border-line bg-card">
          <GoogleIcon /> Google 계정으로 계속하기
        </button>
      </div>
      <p className="mt-6 text-center text-xs leading-relaxed text-sub">
        가족으로 등록된 이메일만 들어올 수 있어요 🔒
      </p>
    </AuthShell>
  );
}
