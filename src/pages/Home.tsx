import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Pin, MessageCircle } from 'lucide-react';
import { useCollection, useFamily } from '../data/store';
import type { CalEvent, Message, Notice, Photo, Routine } from '../data/types';
import { Avatar, cx } from '../components/ui';
import { EventDetail, EventEditor, eventsOn, ddayLabel, eventColor } from '../components/EventSheets';
import { EventRow } from './Calendar';
import { routinesOn } from '../lib/recurrence';
import { WEEK, addDays, ymd, todayYmd, greeting, toMin, shortTime, fmtMD, relTime } from '../lib/dates';
import { HOLIDAYS } from '../lib/holidays';
import { useBadges } from '../components/Layout';

export default function Home() {
  const { me, members, member, family } = useFamily();
  const nav = useNavigate();
  const { rows: events } = useCollection<CalEvent>('events');
  const { rows: routines } = useCollection<Routine>('routines');
  const { rows: notices } = useCollection<Notice>('notices');
  const { rows: photos } = useCollection<Photo>('photos', { orderBy: ['at', 'desc'], limit: 10 });
  const { rows: msgs } = useCollection<Message>('messages', { orderBy: ['at', 'desc'], limit: 1 });
  const badges = useBadges();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [edit, setEdit] = useState<CalEvent | null>(null);

  const today = todayYmd();
  const tomorrow = ymd(addDays(new Date(), 1));
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const kid = members.find((m) => m.id === 'son')!;

  // 아들의 오늘: 루틴 + 일정 합치기
  const kidToday = useMemo(() => {
    const r = routinesOn(routines.filter((x) => x.member === 'son'), today, { includeCancelled: true }).map((i) => ({
      key: 'r' + i.routine.id, emoji: i.routine.emoji, title: i.routine.title, start: i.startTime, end: i.endTime, color: i.routine.color, cancelled: i.cancelled, changed: i.exception?.type === 'change', sub: i.routine.place, pickup: i.routine.pickup, onClick: () => nav('/routines'),
    }));
    const e = eventsOn(events, today).filter((x) => x.members.includes('son')).map((x) => ({
      key: 'e' + x.id, emoji: '📌', title: x.title, start: x.allDay ? '00:00' : x.startTime || '00:00', end: x.allDay ? '23:59' : x.endTime || x.startTime || '00:00', color: eventColor(x, member), cancelled: false, changed: false, sub: x.place, pickup: '' as const, allDay: x.allDay, onClick: () => setDetailId(x.id),
    }));
    return [...e, ...r].sort((a, b) => toMin(a.start) - toMin(b.start));
  }, [routines, events, today, member, nav]);

  const nextKey = kidToday.find((x) => !x.cancelled && toMin(x.end) > nowMin)?.key;
  const ddays = events.filter((e) => e.dday && e.end >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6);
  const pinned = notices.filter((n) => n.pinned || !n.readBy?.includes(me!.id)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at).slice(0, 3);
  const todayList = eventsOn(events, today);
  const tomorrowList = eventsOn(events, tomorrow);
  const d = new Date();
  const lastMsg = msgs[0];
  const detail = events.find((e) => e.id === detailId) ?? null;

  return (
    <div className="animate-rise space-y-5">
      {/* 히어로 */}
      <section className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-[#FF8A5B] via-[#FF7A7A] to-[#F2668B] p-6 text-white shadow-[0_20px_50px_-20px_rgba(255,110,100,0.8)] md:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/15" />
        <div className="pointer-events-none absolute -bottom-16 right-24 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative">
          <div className="text-sm font-semibold opacity-90">
            {d.getFullYear()}년 {d.getMonth() + 1}월 {d.getDate()}일 {WEEK[d.getDay()]}요일 {HOLIDAYS[today] && `· ${HOLIDAYS[today]}`}
          </div>
          <h1 className="mt-1 text-[26px] font-extrabold leading-tight md:text-3xl">
            {greeting()}, {me?.name}! {me?.emoji}
          </h1>
          <p className="mt-1 text-[15px] opacity-90">
            오늘 가족 일정 <b>{todayList.length}개</b>, {kid.name}의 루틴 <b>{kidToday.filter((x) => x.key.startsWith('r') && !x.cancelled).length}개</b>가 있어요
          </p>
          <div className="mt-4 flex items-center gap-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-1.5 rounded-full bg-white/20 py-1 pl-1 pr-3 text-sm font-semibold backdrop-blur">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-base">{m.emoji}</span>
                {m.name}
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {/* 아들의 오늘 */}
          <section className="card p-5">
            <div className="section-title">
              <span className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-full text-lg" style={{ background: kid.color + '22' }}>{kid.emoji}</span>{kid.name}의 오늘</span>
              <Link to="/routines" className="flex items-center text-sm font-semibold text-sub">주간 루틴 <ChevronRight size={16} /></Link>
            </div>
            {kidToday.length === 0 ? (
              <div className="rounded-2xl bg-soft p-6 text-center text-sub">오늘은 일정이 없어요. 신나게 놀아요! 🎈</div>
            ) : (
              <div className="relative">
                <div className="absolute bottom-4 left-[19px] top-4 w-0.5 bg-line" />
                <div className="space-y-1">
                  {kidToday.map((x) => {
                    const done = !x.cancelled && toMin(x.end) <= nowMin;
                    const isNext = x.key === nextKey;
                    const live = isNext && toMin(x.start) <= nowMin;
                    return (
                      <button key={x.key} onClick={x.onClick} className={cx('relative flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-soft', isNext && 'bg-soft')}>
                        <span className={cx('relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl ring-4 ring-card', done && 'grayscale opacity-50')} style={{ background: x.color + '26' }}>{x.emoji}</span>
                        <div className={cx('min-w-0 flex-1', (done || x.cancelled) && 'opacity-50')}>
                          <div className="flex items-center gap-2">
                            <span className={cx('truncate font-bold', x.cancelled && 'line-through')}>{x.title}</span>
                            {live && <span className="shrink-0 animate-pulse rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">지금</span>}
                            {isNext && !live && <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-bg">다음</span>}
                            {x.cancelled && <span className="shrink-0 text-xs font-bold text-red-500">휴강</span>}
                            {x.changed && <span className="shrink-0 text-xs font-bold text-amber-600">시간 변경</span>}
                          </div>
                          <div className="truncate text-[13px] text-sub">
                            {'allDay' in x && x.allDay ? '하루 종일' : `${shortTime(x.start)} – ${shortTime(x.end)}`}
                            {x.sub && ` · ${x.sub}`}
                            {x.pickup && ` · 🚗 ${member(x.pickup).name}`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 오늘·내일 */}
          <section className="card p-5">
            <div className="section-title">
              가족 일정
              <Link to="/calendar" className="flex items-center text-sm font-semibold text-sub">캘린더 <ChevronRight size={16} /></Link>
            </div>
            {[{ label: '오늘', list: todayList }, { label: '내일', list: tomorrowList }].map((g) => (
              <div key={g.label} className="mb-2 last:mb-0">
                <div className="mb-1 px-1 text-xs font-bold text-sub">{g.label}</div>
                {g.list.length === 0 ? <div className="px-1 py-2 text-sm text-sub/70">일정 없음</div> : g.list.map((e) => <EventRow key={e.id} e={e} onClick={() => setDetailId(e.id)} />)}
              </div>
            ))}
          </section>
        </div>

        <div className="space-y-5">
          {/* D-day */}
          {ddays.length > 0 && (
            <section>
              <div className="section-title px-1">다가오는 D-day 🎯</div>
              <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-2 lg:px-0">
                {ddays.map((e) => {
                  const c = eventColor(e, member);
                  return (
                    <button key={e.id} onClick={() => setDetailId(e.id)} className="card w-40 shrink-0 p-4 text-left transition hover:-translate-y-0.5 lg:w-auto">
                      <div className="text-2xl font-black tracking-tight" style={{ color: c }}>{ddayLabel(e.start)}</div>
                      <div className="mt-1 line-clamp-2 text-sm font-bold leading-snug">{e.title}</div>
                      <div className="mt-1 text-xs text-sub">{fmtMD(e.start)}</div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 공지 */}
          <section className="card p-5">
            <div className="section-title">
              공지 📢
              <Link to="/notices" className="flex items-center text-sm font-semibold text-sub">전체 <ChevronRight size={16} /></Link>
            </div>
            {pinned.length === 0 ? <div className="text-sm text-sub">새 공지가 없어요</div> : (
              <div className="space-y-2">
                {pinned.map((n) => {
                  const unread = !n.readBy?.includes(me!.id);
                  return (
                    <Link key={n.id} to="/notices" className={cx('flex items-start gap-3 rounded-2xl p-3 transition hover:brightness-[0.98]', n.important ? 'bg-brand/10' : 'bg-soft')}>
                      <span className="text-2xl">{n.emoji ?? '📌'}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-bold">
                          {n.pinned && <Pin size={13} className="shrink-0 text-brand" />}
                          <span className="truncate">{n.title}</span>
                          {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-brand" />}
                        </div>
                        <div className="line-clamp-1 text-[13px] text-sub">{n.body}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* 대화 미리보기 */}
          <Link to="/chat" className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5">
            <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-600"><MessageCircle size={24} />{badges.chat > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{badges.chat}</span>}</div>
            <div className="min-w-0 flex-1">
              <div className="font-bold">{family?.familyName ?? '우리집'} 가족 대화방</div>
              <div className="truncate text-sm text-sub">{lastMsg ? `${member(lastMsg.by).name}: ${lastMsg.text ?? (lastMsg.sticker ? lastMsg.sticker : '📷 사진')}` : '첫 메시지를 보내보세요'}</div>
            </div>
            {lastMsg && <span className="shrink-0 text-xs text-sub">{relTime(lastMsg.at)}</span>}
          </Link>

          {/* 최근 사진 */}
          <section className="card p-5">
            <div className="section-title">
              최근 사진 📸
              <Link to="/albums" className="flex items-center text-sm font-semibold text-sub">앨범 <ChevronRight size={16} /></Link>
            </div>
            {photos.length === 0 ? <div className="text-sm text-sub">아직 사진이 없어요</div> : (
              <div className="grid grid-cols-4 gap-1.5">
                {photos.slice(0, 8).map((p) => (
                  <Link key={p.id} to={`/albums/${p.albumId}`} className="aspect-square overflow-hidden rounded-xl bg-soft">
                    <img src={p.thumb} alt={p.caption ?? ''} className="h-full w-full object-cover transition hover:scale-105" loading="lazy" />
                  </Link>
                ))}
              </div>
            )}
          </section>

          <div className="flex items-center justify-center gap-2 py-2 text-xs text-sub">
            {members.map((m) => <Avatar key={m.id} m={m} size={22} />)}
            <span>함께 쓰는 공간</span>
          </div>
        </div>
      </div>

      <EventDetail ev={detail} onClose={() => setDetailId(null)} onEdit={(e) => { setDetailId(null); setEdit(e); }} />
      <EventEditor open={!!edit} onClose={() => setEdit(null)} initial={edit} />
    </div>
  );
}
