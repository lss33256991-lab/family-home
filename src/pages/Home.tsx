import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pin } from 'lucide-react';
import { useCollection, useFamily } from '../data/store';
import type { CalEvent, Member, MemberId, Message, Notice, Photo, Routine } from '../data/types';
import { Avatar, cx } from '../components/ui';
import { EventDetail, EventEditor, eventsOn, ddayLabel, eventColor } from '../components/EventSheets';
import { routinesOn } from '../lib/recurrence';
import { WEEK, addDays, ymd, todayYmd, greeting, toMin, shortTime, relTime, parseYmd, diffDays } from '../lib/dates';
import { HOLIDAYS } from '../lib/holidays';
import { useBadges } from '../components/Layout';

/** 홈에 나오는 한 줄 (일정 또는 루틴) */
interface Item {
  key: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  color: string;
  sub?: string;
  cancelled: boolean;
  changed: boolean;
  onClick: () => void;
}

/** 진한 글자색: 가족 색을 어둡게 섞어 흰 바탕에서도 잘 읽히게 */
const deep = (c: string) => `color-mix(in srgb, ${c} 72%, #000)`;

function SectionHead({ title, to, link }: { title: string; to: string; link: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between">
      <h2 className="text-base font-bold">{title}</h2>
      <Link to={to} className="text-[13px] font-semibold text-sub hover:text-ink">
        {link}
      </Link>
    </div>
  );
}

export default function Home() {
  const { me, members, member } = useFamily();
  const nav = useNavigate();
  const { rows: events } = useCollection<CalEvent>('events');
  const { rows: routines } = useCollection<Routine>('routines');
  const { rows: notices } = useCollection<Notice>('notices');
  const { rows: photos } = useCollection<Photo>('photos', { orderBy: ['at', 'desc'], limit: 8 });
  const { rows: msgs } = useCollection<Message>('messages', { orderBy: ['at', 'desc'], limit: 1 });
  const badges = useBadges();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [edit, setEdit] = useState<CalEvent | null>(null);

  const today = todayYmd();
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const kid = members.find((m) => m.id === 'son') ?? members[members.length - 1];
  const todayEvents = useMemo(() => eventsOn(events, today), [events, today]);
  const todayRoutines = useMemo(() => routinesOn(routines, today, { includeCancelled: true }), [routines, today]);

  // 아들의 오늘 (시간 있는 것만): 진행 막대와 "다음 일정" 카드에 사용
  const kidTimeline = useMemo<Item[]>(() => {
    const r = todayRoutines
      .filter((i) => i.routine.member === kid.id && !i.cancelled)
      .map((i) => ({ key: 'r' + i.routine.id, title: i.routine.title, start: i.startTime, end: i.endTime, allDay: false, color: i.routine.color, sub: [i.routine.place, i.routine.pickup && `${member(i.routine.pickup).name} 픽업`].filter(Boolean).join(' · '), cancelled: false, changed: i.exception?.type === 'change', onClick: () => nav('/routines') }));
    const e = todayEvents
      .filter((x) => x.members.includes(kid.id) && !x.allDay && x.startTime)
      .map((x) => ({ key: 'e' + x.id, title: x.title, start: x.startTime!, end: x.endTime || x.startTime!, allDay: false, color: eventColor(x, member), sub: x.place, cancelled: false, changed: false, onClick: () => setDetailId(x.id) }));
    return [...e, ...r].sort((a, b) => toMin(a.start) - toMin(b.start));
  }, [todayRoutines, todayEvents, kid.id, member, nav]);

  const next = kidTimeline.find((x) => toMin(x.end) > nowMin);
  const dayStart = kidTimeline.length ? toMin(kidTimeline[0].start) : 0;
  const dayEnd = kidTimeline.length ? Math.max(...kidTimeline.map((x) => toMin(x.end))) : 1;
  const progress = Math.min(100, Math.max(0, ((nowMin - dayStart) / Math.max(1, dayEnd - dayStart)) * 100));
  const nextBadge = !next ? '오늘 끝!' : toMin(next.start) <= nowMin ? '지금 하는 중' : (() => {
    const m = toMin(next.start) - nowMin;
    return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60 ? `${m % 60}분 ` : ''}후` : `${m}분 후`;
  })();

  // 오늘 목록: 가족 일정 전체 + 아들 루틴(쉬는 것 포함)
  const todayList = useMemo<Item[]>(() => {
    const e = todayEvents.map((x) => ({
      key: 'e' + x.id,
      title: x.title,
      start: x.allDay ? '00:00' : x.startTime || '00:00',
      end: x.allDay ? '23:59' : x.endTime || x.startTime || '23:59',
      allDay: x.allDay,
      color: eventColor(x, member),
      sub: x.checklist?.length ? `준비물 ${x.checklist.filter((c) => c.done).length}/${x.checklist.length} · ${x.checklist.map((c) => c.text).join(', ')}` : [x.place, x.members.map((m) => member(m).name).join(', ')].filter(Boolean).join(' · '),
      cancelled: false,
      changed: false,
      onClick: () => setDetailId(x.id),
    }));
    const r = todayRoutines
      .filter((i) => i.routine.member === kid.id)
      .map((i) => ({
        key: 'r' + i.routine.id,
        title: i.routine.title,
        start: i.startTime,
        end: i.endTime,
        allDay: false,
        color: i.routine.color,
        sub: i.cancelled ? `이번 주 휴강${i.exception?.note ? ` · ${i.exception.note}` : ''}` : i.exception?.type === 'change' ? `시간 변경 · ${i.exception.note ?? ''}` : [`${shortTime(i.endTime)} 끝`, i.routine.pickup ? `${member(i.routine.pickup).name} 픽업` : i.routine.supplies].filter(Boolean).join(' · '),
        cancelled: i.cancelled,
        changed: i.exception?.type === 'change',
        onClick: () => nav('/routines'),
      }));
    return [...e, ...r].sort((a, b) => Number(!a.allDay) - Number(!b.allDay) || toMin(a.start) - toMin(b.start));
  }, [todayEvents, todayRoutines, kid.id, member, nav]);

  // 가족별 오늘 요약
  const summary = (m: Member) => {
    const ev = todayEvents.filter((x) => x.members.includes(m.id)).length;
    const rt = todayRoutines.filter((i) => i.routine.member === m.id && !i.cancelled).length;
    const pk = todayRoutines.filter((i) => i.routine.pickup === m.id && !i.cancelled);
    const parts = [rt && `루틴 ${rt}개`, ev && `일정 ${ev}개`, pk.length && `${shortTime(pk[0].endTime)} 픽업`].filter(Boolean) as string[];
    return parts.length ? parts.slice(0, 2).join(' · ') : '일정 없음';
  };

  const ddays = events.filter((e) => e.dday && e.end >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 3);
  const noticeList = [...notices].filter((n) => n.pinned || !n.readBy?.includes(me!.id)).sort((a, b) => Number(b.important) - Number(a.important) || Number(b.pinned) - Number(a.pinned) || b.at - a.at).slice(0, 3);
  const limit = ymd(addDays(new Date(), 14));
  const upcoming = events.filter((e) => e.start > today && e.start <= limit).sort((a, b) => a.start.localeCompare(b.start) || (a.startTime ?? '').localeCompare(b.startTime ?? '')).slice(0, 5);
  const lastMsg = msgs[0];
  const detail = events.find((e) => e.id === detailId) ?? null;
  const d = new Date();

  return (
    <div className="animate-rise mx-auto max-w-5xl">
      {/* 인사 */}
      <section>
        <div className="text-[13px] font-medium tracking-wide text-sub">
          {d.getMonth() + 1}월 {d.getDate()}일 {WEEK[d.getDay()]}요일{HOLIDAYS[today] && ` · ${HOLIDAYS[today]}`}
        </div>
        <h1 className="mt-1 text-[27px] font-bold leading-tight tracking-tight md:text-[32px]">
          {greeting()}, {me?.name}
        </h1>
      </section>

      {/* 가족 요약 */}
      <section aria-label="가족 오늘" className="mt-4 grid grid-cols-3 gap-2">
        {members.map((m) => (
          <div key={m.id} className="rounded-2xl bg-card px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: m.color }} />
              <span className="truncate">{m.name}</span>
            </div>
            <div className="mt-1 text-xs leading-snug text-sub">{summary(m)}</div>
          </div>
        ))}
      </section>

      <div className="mt-4 grid grid-cols-1 gap-x-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          {/* 다음 일정 */}
          <section aria-label="다음 일정" className="rounded-3xl bg-ink p-[18px] text-bg">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider opacity-70">{kid.name} · 다음 일정</span>
              <span className="rounded-full bg-[#9EE6C4] px-2.5 py-0.5 text-xs font-semibold text-[#1C1B1F]">{nextBadge}</span>
            </div>
            {next ? (
              <button onClick={next.onClick} className="mt-2 block w-full text-left">
                <div className="text-[26px] font-bold tracking-tight">{next.title}</div>
                <div className="mt-0.5 text-sm opacity-80">
                  {shortTime(next.start)} – {shortTime(next.end)}
                  {next.sub && ` · ${next.sub}`}
                </div>
              </button>
            ) : (
              <div className="mt-2">
                <div className="text-[22px] font-bold tracking-tight">{kidTimeline.length ? '오늘 일정을 다 마쳤어요' : '오늘은 일정이 없어요'}</div>
                <div className="mt-0.5 text-sm opacity-80">푹 쉬어요 😊</div>
              </div>
            )}
            {kidTimeline.length > 0 && (
              <>
                <div className="relative mt-4 h-1.5 rounded-full bg-bg/20">
                  <div className="absolute inset-y-0 left-0 rounded-full bg-[#9EE6C4]" style={{ width: `${progress}%` }} />
                </div>
                <div className="mt-2 flex justify-between gap-2 text-[11px] tabular-nums opacity-70">
                  {kidTimeline.slice(0, 3).map((x) => (
                    <span key={x.key} className="truncate">
                      {shortTime(x.start)} {x.title.replace(/\s*\(.*\)$/, '').slice(0, 4)}
                    </span>
                  ))}
                  <span className="shrink-0">{`${Math.floor(dayEnd / 60)}:${String(dayEnd % 60).padStart(2, '0')}`} 귀가</span>
                </div>
              </>
            )}
          </section>

          {/* 오늘 */}
          <section aria-label="오늘 일정" className="mt-5">
            <SectionHead title="오늘" to="/calendar" link="캘린더 보기" />
            {todayList.length === 0 ? (
              <div className="rounded-2xl bg-card px-4 py-5 text-center text-sm text-sub">오늘은 가족 일정이 없어요</div>
            ) : (
              <div className="divide-y divide-line">
                {todayList.map((x) => {
                  const past = !x.allDay && toMin(x.end) <= nowMin;
                  return (
                    <button key={x.key} onClick={x.onClick} className={cx('flex w-full items-center gap-3.5 py-3 text-left transition hover:bg-soft/50', (past || x.cancelled) && 'opacity-50')}>
                      <span className={cx('w-11 shrink-0 text-[13px] font-semibold tabular-nums', x === next ? 'text-ink' : 'text-sub')}>{x.allDay ? '종일' : shortTime(x.start)}</span>
                      <span className="h-7 w-[3px] shrink-0 rounded-full" style={{ background: x.color }} />
                      <span className="min-w-0 flex-1">
                        <span className={cx('block truncate text-[15px] font-semibold', x.cancelled && 'line-through')}>{x.title}</span>
                        {x.sub && <span className={cx('block truncate text-xs', x.changed ? 'font-semibold text-amber-600' : 'text-sub')}>{x.sub}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* D-day */}
          {ddays.length > 0 && (
            <section aria-label="디데이" className="mt-4 grid grid-cols-3 gap-2">
              {ddays.map((e) => (
                <button key={e.id} onClick={() => setDetailId(e.id)} className="min-w-0 rounded-2xl border border-line px-3 py-2.5 text-left transition hover:bg-card">
                  <div className="text-[15px] font-bold tabular-nums" style={{ color: deep(eventColor(e, member)) }}>{ddayLabel(e.start)}</div>
                  <div className="truncate text-xs text-sub">{e.title}</div>
                </button>
              ))}
            </section>
          )}
        </div>

        <div className="mt-7 lg:mt-0">
          {/* 공지 */}
          <section aria-label="공지">
            <SectionHead title="공지" to="/notices" link={`전체 ${notices.length}`} />
            {noticeList.length === 0 ? (
              <div className="rounded-2xl bg-card px-4 py-5 text-center text-sm text-sub">새 공지가 없어요</div>
            ) : (
              <div className="divide-y divide-line/70 rounded-[20px] bg-card px-4">
                {noticeList.map((n) => {
                  const unread = !n.readBy?.includes(me!.id);
                  return (
                    <Link key={n.id} to="/notices" className="flex gap-3 py-3">
                      <Pin size={17} className={cx('mt-0.5 shrink-0', n.pinned ? 'text-ink' : 'text-sub/60')} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {n.important && <span className="shrink-0 rounded-md bg-[#C2413B] px-1.5 py-px text-[11px] font-bold text-white">중요</span>}
                          <span className="truncate text-[15px] font-semibold">{n.title}</span>
                          {unread && <span className="ml-auto h-[7px] w-[7px] shrink-0 rounded-full bg-[#E5484D]" />}
                        </div>
                        <div className="mt-0.5 truncate text-[13px] text-sub">{n.body.replace(/\s+/g, ' ')}</div>
                        <div className="mt-1.5 text-xs text-sub">
                          {member(n.by).name} · {relTime(n.at)} · 확인 {n.readBy?.length ?? 0}/{members.length}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* 다가오는 일정 */}
          <section aria-label="다가오는 일정" className="mt-7">
            <SectionHead title="다가오는 일정" to="/calendar" link="2주 안" />
            {upcoming.length === 0 ? (
              <div className="rounded-2xl bg-card px-4 py-5 text-center text-sm text-sub">2주 안에 예정된 일정이 없어요</div>
            ) : (
              <div className="flex flex-col gap-2">
                {upcoming.map((e) => {
                  const s = parseYmd(e.start);
                  const days = diffDays(e.start, e.end);
                  return (
                    <button key={e.id} onClick={() => setDetailId(e.id)} className="flex items-center gap-3.5 rounded-[18px] bg-card px-3.5 py-2.5 text-left transition hover:brightness-[0.98]">
                      <span className="w-10 shrink-0 text-center">
                        <span className="block text-[11px] font-semibold text-sub">{days > 0 ? `${WEEK[s.getDay()]}–${WEEK[parseYmd(e.end).getDay()]}` : WEEK[s.getDay()]}</span>
                        <span className="block text-xl font-bold leading-tight tabular-nums">{s.getDate()}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">{e.title}</span>
                        <span className="block truncate text-xs text-sub">
                          {e.allDay ? (days > 0 ? `${days + 1}일간` : '하루 종일') : `${shortTime(e.startTime)}${e.endTime ? ` – ${shortTime(e.endTime)}` : ''}`}
                          {e.place && ` · ${e.place}`}
                        </span>
                      </span>
                      <span className="flex shrink-0 gap-1" aria-label={e.members.map((m: MemberId) => member(m).name).join(', ')}>
                        {e.members.map((m) => (
                          <span key={m} className="h-2 w-2 rounded-full" style={{ background: member(m).color }} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 최근 사진 */}
          {photos.length > 0 && (
            <section aria-label="최근 사진" className="mt-7">
              <SectionHead title="최근 사진" to="/albums" link="앨범" />
              <div className="grid grid-cols-4 gap-1.5">
                {photos.slice(0, 4).map((p) => (
                  <Link key={p.id} to={`/albums/${p.albumId}`} className="aspect-square overflow-hidden rounded-xl bg-soft">
                    <img src={p.thumb} alt={p.caption ?? ''} loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 대화 */}
          <Link to="/chat" aria-label="가족 대화방" className="mt-5 flex items-center gap-3 rounded-[20px] bg-card px-3.5 py-3 transition hover:brightness-[0.98]">
            {lastMsg ? <Avatar m={member(lastMsg.by)} size={40} /> : <span className="h-10 w-10 rounded-full bg-soft" />}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">가족 대화방</span>
              <span className="block truncate text-[13px] text-sub">{lastMsg ? `${member(lastMsg.by).name}: ${lastMsg.text ?? (lastMsg.sticker ? `${lastMsg.sticker} 스티커` : '사진')}` : '첫 메시지를 보내 보세요'}</span>
            </span>
            {badges.chat > 0 && <span className="grid h-[22px] min-w-[22px] place-items-center rounded-full bg-[#E5484D] px-1.5 text-xs font-bold text-white">{badges.chat}</span>}
          </Link>
        </div>
      </div>

      <EventDetail ev={detail} onClose={() => setDetailId(null)} onEdit={(e) => { setDetailId(null); setEdit(e); }} />
      <EventEditor open={!!edit} onClose={() => setEdit(null)} initial={edit} />
    </div>
  );
}
