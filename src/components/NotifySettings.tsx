import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { useDoc, useFamily, toast } from '../data/store';
import { DEFAULT_PREFS, disablePush, enablePush, isIOS, pushState, type NotifyPrefs, type PushState } from '../lib/push';
import { Toggle, cx } from './ui';

const MIN_OPTIONS = [
  { v: 0, l: '끔' },
  { v: 10, l: '10분 전' },
  { v: 30, l: '30분 전' },
  { v: 60, l: '1시간 전' },
];

const STATE_MSG: Partial<Record<PushState, string>> = {
  demo: '데모 모드에서는 알림을 켤 수 없어요. 실제 사이트에서 켜 주세요.',
  'no-key': '관리자 설정(웹 푸시 키)이 아직 없어요. 가이드의 “알림 키 넣기”를 해 주세요.',
  'ios-install': '아이폰·아이패드는 먼저 Safari 공유 버튼 ⬆️ → “홈 화면에 추가” 후, 홈 화면의 우리집 앱에서 켜 주세요.',
  unsupported: '이 브라우저는 알림을 지원하지 않아요. Chrome·Safari(홈 화면 앱)·삼성 인터넷을 써 주세요.',
  denied: '알림이 차단돼 있어요. 브라우저(또는 휴대폰) 설정에서 이 사이트의 알림을 허용으로 바꿔 주세요.',
};

export default function NotifySettings() {
  const { backend, me } = useFamily();
  const saved = useDoc<Partial<NotifyPrefs>>(`notifyPrefs/${me!.id}`);
  const prefs: NotifyPrefs = { ...DEFAULT_PREFS, ...(saved ?? {}) };
  const [state, setState] = useState<PushState>(() => pushState(backend));
  const [busy, setBusy] = useState(false);
  useEffect(() => setState(pushState(backend)), [backend]);

  const set = (p: Partial<NotifyPrefs>) => backend.set(`notifyPrefs/${me!.id}`, { ...prefs, ...p });

  const toggleDevice = async () => {
    setBusy(true);
    try {
      if (state === 'on') {
        await disablePush(backend);
        setState('off');
        toast('이 기기 알림을 껐어요');
      } else {
        const s = await enablePush(backend, me!.id);
        setState(s);
        if (s === 'on') toast('이 기기에서 알림을 받아요 🔔');
        else if (STATE_MSG[s]) toast(STATE_MSG[s]!);
      }
    } catch (e) {
      toast('알림을 켜지 못했어요: ' + ((e as Error).message || ''));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card mb-4 p-5">
      <div className="section-title">🔔 알림</div>
      <div className={cx('flex items-center gap-3 rounded-2xl p-4', state === 'on' ? 'bg-emerald-500/10' : 'bg-soft')}>
        <div className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-full', state === 'on' ? 'bg-emerald-500 text-white' : 'bg-card text-sub')}>{state === 'on' ? <Bell size={20} /> : <BellOff size={20} />}</div>
        <div className="min-w-0 flex-1">
          <div className="font-bold">{state === 'on' ? '이 기기에서 알림 받는 중' : '이 기기는 알림이 꺼져 있어요'}</div>
          <div className="text-xs text-sub">휴대폰, 아이패드, PC마다 따로 켜야 해요</div>
        </div>
        <button className={state === 'on' ? 'btn-soft bg-card px-3 py-2 text-sm' : 'btn-primary px-3 py-2 text-sm'} onClick={toggleDevice} disabled={busy}>
          {state === 'on' ? '끄기' : '켜기'}
        </button>
      </div>
      {STATE_MSG[state] && <p className="mt-2 rounded-xl bg-amber-400/10 px-3 py-2 text-[13px] text-amber-800 dark:text-amber-200">{STATE_MSG[state]}</p>}
      {state !== 'on' && isIOS() && !STATE_MSG[state] && <p className="mt-2 text-xs text-sub">아이폰은 iOS 16.4 이상, 홈 화면에 추가한 앱에서만 알림을 받을 수 있어요.</p>}

      <div className="mt-5 space-y-4">
        <div>
          <div className="mb-2 text-[15px] font-medium">📅 시간이 정해진 일정</div>
          <div className="flex flex-wrap gap-2">
            {MIN_OPTIONS.map((o) => (
              <button key={o.v} onClick={() => set({ timedBefore: o.v })} className={cx('chip', prefs.timedBefore === o.v ? 'border-ink bg-ink text-bg' : 'border-line')}>{o.l}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 text-[15px] font-medium">🔁 주간 루틴 (학원·운동)</div>
          <div className="flex flex-wrap gap-2">
            {MIN_OPTIONS.map((o) => (
              <button key={o.v} onClick={() => set({ routineBefore: o.v })} className={cx('chip', prefs.routineBefore === o.v ? 'border-ink bg-ink text-bg' : 'border-line')}>{o.l}</button>
            ))}
          </div>
        </div>
        <div className="space-y-3 rounded-3xl bg-soft p-4">
          <Toggle on={prefs.allDayEve} onChange={(v) => set({ allDayEve: v })} label="하루 종일 일정은 전날 저녁 8시에" />
          <Toggle on={prefs.pickup} onChange={(v) => set({ pickup: v })} label="🚗 내가 픽업 담당이면 끝나기 20분 전" />
          <Toggle on={prefs.morning} onChange={(v) => set({ morning: v })} label="☀️ 아침 7시 오늘 일정 요약" />
          <Toggle on={prefs.news} onChange={(v) => set({ news: v })} label="📢 가족이 새 일정·공지를 올리면" />
          <Toggle on={prefs.chat} onChange={(v) => set({ chat: v })} label="💬 새 대화 메시지" />
        </div>
        <p className="text-xs leading-relaxed text-sub">
          알림은 약 10분마다 확인해서 보내요. 그래서 몇 분 늦게 올 수 있어요. 밤 10시부터 아침 7시까지는 새 글·대화 알림을 보내지 않아요. 일정 알림은 그 시간에도 와요.
        </p>
      </div>
    </section>
  );
}
