import { useState } from 'react';
import { useFamily, toast } from '../data/store';
import { AuthShell, Brand } from './Login';
import { DEFAULT_MEMBERS } from '../data/seed';
import type { FamilyConfig, MemberId } from '../data/types';
import { MEMBER_IDS } from '../data/types';
import { authErrorMessage } from '../data/backend';
import { cx, EmojiGrid } from '../components/ui';

export function VerifyEmail() {
  const { backend, user, refreshUser } = useFamily();
  const [busy, setBusy] = useState(false);
  return (
    <AuthShell>
      <Brand />
      <div className="card p-6 text-center">
        <div className="mb-3 text-5xl">📬</div>
        <h2 className="text-xl font-bold">이메일 인증이 필요해요</h2>
        <p className="mt-2 text-sm leading-relaxed text-sub">
          <b className="text-ink">{user?.email}</b> 로 인증 메일을 보냈어요.
          <br />
          메일의 링크를 누른 뒤 아래 버튼을 눌러주세요.
          <br />
          (메일이 안 보이면 스팸함도 확인해 주세요)
        </p>
        <button
          className="btn-primary mt-5 w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await refreshUser();
            setBusy(false);
          }}
        >
          인증했어요
        </button>
        <div className="mt-3 flex justify-center gap-4 text-sm text-sub">
          <button onClick={() => backend.auth.sendVerify().then(() => toast('인증 메일을 다시 보냈어요'), (e) => toast(authErrorMessage(e)))}>메일 다시 보내기</button>
          <span>·</span>
          <button onClick={() => backend.auth.signOut()}>다른 계정으로</button>
        </div>
      </div>
    </AuthShell>
  );
}

export function NotFamily() {
  const { backend, user } = useFamily();
  return (
    <AuthShell>
      <Brand />
      <div className="card p-6 text-center">
        <div className="mb-3 text-5xl">🔒</div>
        <h2 className="text-xl font-bold">가족만 들어올 수 있어요</h2>
        <p className="mt-2 text-sm leading-relaxed text-sub">
          <b className="text-ink">{user?.email}</b> 은(는) 아직 가족 명단에 없어요.
          <br />
          먼저 가입한 가족에게 <b>설정 → 가족 이메일</b>에
          <br />이 주소를 추가해 달라고 말해 주세요.
        </p>
        <button className="btn-soft mt-5 w-full" onClick={() => backend.auth.signOut()}>
          다른 계정으로 로그인
        </button>
      </div>
    </AuthShell>
  );
}

/** 맨 처음 가입한 사람이 가족 명단을 만드는 화면 */
export function FamilySetup() {
  const { backend, user } = useFamily();
  const [familyName, setFamilyName] = useState('우리집');
  const [emails, setEmails] = useState<string[]>([user?.email ?? '', '', '']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const labels = ['나', '가족 2', '가족 3'];

  const save = async () => {
    const list = Array.from(new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean)));
    if (!list.includes(user!.email)) list.unshift(user!.email);
    setBusy(true);
    setErr('');
    try {
      const cfg: Omit<FamilyConfig, 'members'> & { members: FamilyConfig['members'] } = {
        familyName: familyName.trim() || '우리집',
        emails: list,
        members: { dad: { ...DEFAULT_MEMBERS.dad }, mom: { ...DEFAULT_MEMBERS.mom }, son: { ...DEFAULT_MEMBERS.son } },
        createdAt: Date.now(),
      };
      await backend.set('config/family', cfg);
    } catch (e) {
      setErr(authErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <Brand />
      <div className="card p-6">
        <h2 className="text-xl font-bold">우리 가족 공간 만들기 ✨</h2>
        <p className="mt-1 text-sm text-sub">처음 오셨네요! 함께 쓸 가족의 이메일을 적어주세요. 여기 적힌 사람만 들어올 수 있어요.</p>
        <div className="mt-5 space-y-3">
          <label className="block">
            <span className="label">가족 이름</span>
            <input className="input" value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="예: 행복한 우리집" />
          </label>
          {emails.map((em, i) => (
            <label key={i} className="block">
              <span className="label">{labels[i]} 이메일</span>
              <input className="input" type="email" value={em} disabled={i === 0} onChange={(e) => setEmails(emails.map((x, j) => (j === i ? e.target.value : x)))} placeholder="family@naver.com" />
            </label>
          ))}
          <p className="text-xs text-sub">나중에 설정에서 언제든 추가·변경할 수 있어요.</p>
          {err && <div className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600">{err}</div>}
          <button className="btn-primary w-full" disabled={busy} onClick={save}>
            가족 공간 만들기
          </button>
        </div>
      </div>
    </AuthShell>
  );
}

export const COLORS = ['#4C7DFF', '#FF6F7D', '#22B573', '#F5A524', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#64748B'];

/** 첫 로그인: 나는 누구? */
export function Onboarding() {
  const { backend, user, family } = useFamily();
  const taken = (id: MemberId) => !!family?.members[id]?.email && family.members[id].email !== user?.email;
  const [pick, setPick] = useState<MemberId | null>(MEMBER_IDS.find((id) => !taken(id)) ?? null);
  const base = pick ? family!.members[pick] : null;
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [color, setColor] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!pick || !base) return;
    setBusy(true);
    await backend.update('config/family', {
      [`members.${pick}`]: { ...base, name: name.trim() || base.name, emoji: emoji || base.emoji, color: color || base.color, email: user!.email },
    });
  };

  return (
    <AuthShell>
      <div className="card p-6">
        <h2 className="text-xl font-bold">반가워요! 누구신가요? 👋</h2>
        <p className="mt-1 text-sm text-sub">가족 안에서 나의 자리를 골라 주세요.</p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {MEMBER_IDS.map((id) => {
            const m = family!.members[id];
            const dis = taken(id);
            return (
              <button
                key={id}
                disabled={dis}
                onClick={() => { setPick(id); setName(''); setEmoji(''); setColor(''); }}
                className={cx('flex flex-col items-center gap-1 rounded-2xl border-2 py-4 transition disabled:opacity-40', pick === id ? 'border-brand bg-brand/5' : 'border-line')}
              >
                <span className="text-4xl">{m.emoji}</span>
                <span className="font-bold">{m.name}</span>
                {dis && <span className="text-[11px] text-sub">이미 등록됨</span>}
              </button>
            );
          })}
        </div>
        {base && (
          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="label">부를 이름</span>
              <input className="input" placeholder={base.name} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div>
              <span className="label">내 색깔</span>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button key={c} onClick={() => setColor(c)} className={cx('h-9 w-9 rounded-full transition', (color || base.color) === c && 'ring-4 ring-offset-2 ring-offset-card')} style={{ background: c, ['--tw-ring-color' as string]: c + '66' }} />
                ))}
              </div>
            </div>
            <div>
              <span className="label">내 캐릭터 {emoji || base.emoji}</span>
              <EmojiGrid onPick={setEmoji} list={'🐻 🐰 🦖 🐯 🦊 🐼 🐨 🐸 🐵 🐧 🦁 🐶 🐱 🦄 🐳 🚀'.split(' ')} />
            </div>
            <button className="btn-primary w-full" disabled={busy} onClick={save}>
              시작하기
            </button>
          </div>
        )}
      </div>
    </AuthShell>
  );
}
