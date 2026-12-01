import { useEffect, useState } from 'react';
import { LogOut, Moon, Sun, Smartphone, Mail, KeyRound, Trash2, Plus, RotateCcw } from 'lucide-react';
import { useFamily, toast } from '../data/store';
import { authErrorMessage } from '../data/backend';
import { PageHeader, Avatar, Field, cx, EmojiGrid, Sheet, ask } from '../components/ui';
import { COLORS } from './Gate';
import { isDemo } from '../lib/backend';
import { resetDemo } from '../data/demoBackend';
import NotifySettings from '../components/NotifySettings';

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14141A' : '#F5F4F1');
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* noop */ }
  }, [dark]);
  return [dark, setDark] as const;
}

export default function Settings() {
  const { backend, me, family, user, members } = useFamily();
  const [dark, setDark] = useTheme();
  const [name, setName] = useState(me!.name);
  const [emoji, setEmoji] = useState(me!.emoji);
  const [color, setColor] = useState(me!.color);
  const [newEmail, setNewEmail] = useState('');
  const [familyName, setFamilyName] = useState(family?.familyName ?? '');
  const [pwOpen, setPwOpen] = useState(false);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [installOpen, setInstallOpen] = useState(false);

  const saveProfile = async () => {
    await backend.update('config/family', { [`members.${me!.id}`]: { ...me!, name: name.trim() || me!.name, emoji, color } });
    toast('프로필을 저장했어요');
  };

  const addEmail = async () => {
    const e = newEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) return toast('이메일 주소를 확인해 주세요');
    await backend.update('config/family', { emails: [...new Set([...(family?.emails ?? []), e])] });
    setNewEmail('');
    toast(`${e} 을(를) 가족으로 추가했어요`);
  };

  const removeEmail = async (e: string) => {
    if (e === user?.email) return toast('내 이메일은 지울 수 없어요');
    if (!ask(`${e} 을(를) 가족 명단에서 뺄까요? 이 사람은 더 이상 들어올 수 없어요.`)) return;
    const owner = members.find((m) => m.email === e);
    await backend.update('config/family', {
      emails: (family?.emails ?? []).filter((x) => x !== e),
      ...(owner ? { [`members.${owner.id}`]: { ...owner, email: '' } } : {}),
    });
  };

  return (
    <div className="animate-rise mx-auto max-w-2xl">
      <PageHeader title="설정 ⚙️" />

      <section className="card mb-4 p-5">
        <div className="mb-4 flex items-center gap-4">
          <Avatar m={{ ...me!, emoji, color }} size={64} />
          <div>
            <div className="text-xl font-extrabold">{name || me!.name}</div>
            <div className="text-sm text-sub">{user?.email}</div>
          </div>
        </div>
        <div className="space-y-4">
          <Field label="부를 이름"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <div>
            <span className="label">내 색깔 (캘린더에 표시돼요)</span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => <button key={c} onClick={() => setColor(c)} className={cx('h-9 w-9 rounded-full transition', color === c && 'scale-110 ring-4 ring-offset-2 ring-offset-card')} style={{ background: c, ['--tw-ring-color' as string]: c + '66' }} />)}
            </div>
          </div>
          <div>
            <span className="label">내 캐릭터</span>
            <EmojiGrid onPick={setEmoji} list={'🐻 🐰 🦖 🐯 🦊 🐼 🐨 🐸 🐵 🐧 🦁 🐶 🐱 🦄 🐳 🚀'.split(' ')} />
          </div>
          <button className="btn-primary w-full" onClick={saveProfile}>프로필 저장</button>
        </div>
      </section>

      <NotifySettings />

      <section className="card mb-4 p-5">
        <div className="section-title">👨‍👩‍👦 가족 이메일 <span className="text-xs font-medium text-sub">여기 있는 사람만 들어올 수 있어요</span></div>
        <div className="space-y-2">
          {(family?.emails ?? []).map((e) => {
            const m = members.find((x) => x.email === e);
            return (
              <div key={e} className="flex items-center gap-3 rounded-2xl bg-soft px-3 py-2.5">
                {m ? <Avatar m={m} size={30} /> : <div className="grid h-[30px] w-[30px] place-items-center rounded-full bg-card text-sub"><Mail size={14} /></div>}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{e}</div>
                  <div className="text-xs text-sub">{m ? m.name : '아직 들어오지 않음'}</div>
                </div>
                {e !== user?.email && <button onClick={() => removeEmail(e)} className="icon-btn h-8 w-8" aria-label="빼기"><Trash2 size={15} /></button>}
              </div>
            );
          })}
          <div className="flex gap-2 pt-1">
            <input className="input py-2.5" type="email" placeholder="가족 이메일 추가" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addEmail()} />
            <button className="btn-soft shrink-0 px-3" onClick={addEmail}><Plus size={18} /></button>
          </div>
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <Field label="가족 공간 이름">
            <div className="flex gap-2">
              <input className="input py-2.5" value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
              <button className="btn-soft shrink-0" onClick={() => backend.update('config/family', { familyName: familyName.trim() || '우리집' }).then(() => toast('이름을 바꿨어요'))}>저장</button>
            </div>
          </Field>
        </div>
      </section>

      <section className="card mb-4 divide-y divide-line overflow-hidden">
        <button className="flex w-full items-center gap-3 px-5 py-4 text-left font-semibold hover:bg-soft" onClick={() => setDark(!dark)}>
          {dark ? <Sun size={20} /> : <Moon size={20} />} {dark ? '밝은 화면으로' : '어두운 화면으로'}
        </button>
        <button className="flex w-full items-center gap-3 px-5 py-4 text-left font-semibold hover:bg-soft" onClick={() => setInstallOpen(true)}>
          <Smartphone size={20} /> 휴대폰 홈 화면에 앱처럼 설치하기
        </button>
        {user?.provider === 'password' && (
          <button className="flex w-full items-center gap-3 px-5 py-4 text-left font-semibold hover:bg-soft" onClick={() => setPwOpen(true)}>
            <KeyRound size={20} /> 비밀번호 바꾸기
          </button>
        )}
        {isDemo && (
          <button className="flex w-full items-center gap-3 px-5 py-4 text-left font-semibold hover:bg-soft" onClick={() => ask('데모 데이터를 처음 상태로 되돌릴까요?') && resetDemo()}>
            <RotateCcw size={20} /> 데모 데이터 초기화
          </button>
        )}
        <button className="flex w-full items-center gap-3 px-5 py-4 text-left font-semibold text-red-500 hover:bg-soft" onClick={() => backend.auth.signOut()}>
          <LogOut size={20} /> 로그아웃
        </button>
      </section>
      <p className="pb-4 text-center text-xs text-sub">우리집 v1.0 · {isDemo ? '데모 모드' : 'Firebase 연결됨'}</p>

      <Sheet open={pwOpen} onClose={() => setPwOpen(false)} title="비밀번호 바꾸기" footer={<button className="btn-primary w-full" onClick={async () => { try { await backend.auth.changePassword(cur, next); toast('비밀번호를 바꿨어요'); setPwOpen(false); setCur(''); setNext(''); } catch (e) { toast(authErrorMessage(e)); } }}>바꾸기</button>}>
        <div className="space-y-3">
          <Field label="지금 비밀번호"><input type="password" className="input" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
          <Field label="새 비밀번호 (6자 이상)"><input type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></Field>
        </div>
      </Sheet>

      <Sheet open={installOpen} onClose={() => setInstallOpen(false)} title="앱처럼 설치하기 📲">
        <div className="space-y-4 text-[15px] leading-relaxed">
          <div className="rounded-3xl bg-soft p-4">
            <div className="mb-1 font-bold">🍎 아이폰 · 아이패드 (Safari)</div>
            1. Safari로 이 사이트를 열어요<br />2. 아래쪽(아이패드는 위쪽) <b>공유 버튼 ⬆️</b> 누르기<br />3. <b>“홈 화면에 추가”</b> 누르기
          </div>
          <div className="rounded-3xl bg-soft p-4">
            <div className="mb-1 font-bold">🤖 안드로이드 (Chrome · 삼성 인터넷)</div>
            1. 오른쪽 위 <b>⋮ 메뉴</b> (삼성 인터넷은 아래 ≡)<br />2. <b>“홈 화면에 추가”</b> 또는 <b>“앱 설치”</b>
          </div>
          <div className="rounded-3xl bg-soft p-4">
            <div className="mb-1 font-bold">💻 PC (Chrome · Edge)</div>
            주소창 오른쪽의 <b>설치 아이콘 ⊕</b>을 누르면 바탕화면 앱이 돼요.
          </div>
        </div>
      </Sheet>
    </div>
  );
}
