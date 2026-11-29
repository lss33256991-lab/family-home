import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Repeat } from 'lucide-react';
import { useCollection, useFamily } from '../data/store';
import type { CalEvent, MemberId, Routine } from '../data/types';
import { CATEGORIES } from '../data/types';
import { Segmented, Sheet, cx, AvatarStack, Empty } from '../components/ui';
import { EventDetail, EventEditor, eventColor, eventsOn, timeLabel } from '../components/EventSheets';
import { RoutineDetail, RoutineEditor } from '../components/RoutineSheets';
import { WEEK, addDays, addMonths, monthGrid, ymd, todayYmd, fmtMDW, startOfWeek, diffDays, shortTime } from '../lib/dates';
import { HOLIDAYS } from '../lib/holidays';
import { routinesOn } from '../lib/recurrence';

const MAX_LANES = 3;

interface Seg { ev: CalEvent; c0: number; c1: number; lane: number; startsHere: boolean; endsHere: boolean }

function layoutWeek(week: Date[], events: CalEvent[]): { segs: Seg[]; overflow: number[] } {
  const ws = ymd(week[0]), we = ymd(week[6]);
  const inWeek = events
    .filter((e) => e.start <= we && e.end >= ws)
    .sort((a, b) => {
      const la = a.start === a.end ? 0 : 1, lb = b.start === b.end ? 0 : 1;
      return lb - la || a.start.localeCompare(b.start) || Number(a.allDay ? 0 : 1) - Number(b.allDay ? 0 : 1) || (a.startTime ?? '').localeCompare(b.startTime ?? '');
    });
  const lanes: boolean[][] = [];
  const segs: Seg[] = [];
  const overflow = Array(7).fill(0);
  for (const ev of inWeek) {
    const c0 = Math.max(0, week.findIndex((d) => ymd(d) >= ev.start));
    let c1 = 6;
    for (let i = 6; i >= 0; i--) if (ymd(week[i]) <= ev.end) { c1 = i; break; }
    let lane = lanes.findIndex((row) => row.slice(c0, c1 + 1).every((x) => !x));
    if (lane === -1) { lane = lanes.length; lanes.push(Array(7).fill(false)); }
    if (lane >= MAX_LANES) {
      for (let i = c0; i <= c1; i++) overflow[i]++;
      continue;
    }
    for (let i = c0; i <= c1; i++) lanes[lane][i] = true;
    segs.push({ ev, c0, c1, lane, startsHere: ev.start >= ws, endsHere: ev.end <= we });
  }
  return { segs, overflow };
}

export default function CalendarPage() {
  const { member, members } = useFamily();
  const { rows: events } = useCollection<CalEvent>('events');
  const { rows: routines } = useCollection<Routine>('routines');
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [view, setView] = useState<'month' | 'week'>('month');
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [filter, setFilter] = useState<MemberId[]>([]);
  const [withRoutines, setWithRoutines] = useState(false);
  const [dayOpen, setDayOpen] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ ev?: CalEvent | null; date?: string } | null>(null);
  const [routineDetail, setRoutineDetail] = useState<{ id: string; date: string } | null>(null);
  const [routineEdit, setRoutineEdit] = useState<Routine | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const visible = useMemo(() => (filter.length ? events.filter((e) => e.members.some((m) => filter.includes(m))) : events), [events, filter]);
  const visRoutines = useMemo(() => (filter.length ? routines.filter((r) => filter.includes(r.member)) : routines), [routines, filter]);
  const weeks = useMemo(() => monthGrid(cursor.getFullYear(), cursor.getMonth()), [cursor]);
  const today = todayYmd();
  const detail = events.find((e) => e.id === detailId) ?? null;

  const routineInst = useMemo(() => {
    if (!routineDetail) return null;
    const r = routines.find((x) => x.id === routineDetail.id);
    return r ? routinesOn([r], routineDetail.date, { includeCancelled: true })[0] ?? null : null;
  }, [routineDetail, routines]);

  const go = (n: number) => {
    if (view === 'month') setCursor(addMonths(cursor, n));
    else setWeekStart(addDays(weekStart, 7 * n));
  };
  const goToday = () => {
    setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    setWeekStart(startOfWeek(new Date()));
  };

  const title = view === 'month' ? `${cursor.getFullYear()}년 ${cursor.getMonth() + 1}월` : `${weekStart.getMonth() + 1}월 ${weekStart.getDate()}일 주`;

  return (
    <div className="animate-rise">
      {/* 상단 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h1 className="mr-1 text-[26px] font-extrabold tracking-tight">{title}</h1>
          <button className="icon-btn" onClick={() => go(-1)} aria-label="이전"><ChevronLeft size={22} /></button>
          <button className="icon-btn" onClick={() => go(1)} aria-label="다음"><ChevronRight size={22} /></button>
          <button className="btn-soft px-3 py-1.5 text-sm" onClick={goToday}>오늘</button>
        </div>
        <div className="flex items-center gap-2">
          <Segmented value={view} onChange={setView} options={[{ value: 'month', label: '월간' }, { value: 'week', label: '주간' }]} />
          <button className="btn-primary hidden px-3.5 py-2.5 md:inline-flex" onClick={() => setEdit({ date: today })}><Plus size={18} /> 일정 추가</button>
        </div>
      </div>

      {/* 필터 */}
      <div className="no-scrollbar -mx-4 mb-3 flex items-center gap-2 overflow-x-auto px-4">
        {members.map((m) => {
          const on = filter.length === 0 || filter.includes(m.id);
          return (
            <button key={m.id} onClick={() => setFilter(filter.includes(m.id) ? filter.filter((x) => x !== m.id) : [...filter, m.id])} className={cx('chip shrink-0 transition', !on && 'opacity-40')} style={{ borderColor: m.color + '66', background: filter.includes(m.id) ? m.color + '18' : undefined }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} /> {m.emoji} {m.name}
            </button>
          );
        })}
        <div className="mx-1 h-5 w-px shrink-0 bg-line" />
        <button onClick={() => setWithRoutines(!withRoutines)} className={cx('chip shrink-0', withRoutines ? 'border-brand bg-brand/10 text-brand' : 'border-line text-sub')}>
          <Repeat size={14} /> 주간 루틴 함께 보기
        </button>
      </div>

      {view === 'month' ? (
        <div
          className="card select-none overflow-hidden p-0"
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            if (!touch.current) return;
            const dx = e.changedTouches[0].clientX - touch.current.x;
            const dy = e.changedTouches[0].clientY - touch.current.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
            touch.current = null;
          }}
        >
          <div className="grid grid-cols-7 border-b border-line">
            {WEEK.map((w, i) => (
              <div key={w} className={cx('py-2 text-center text-xs font-bold', i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-sub')}>{w}</div>
            ))}
          </div>
          {weeks.map((week, wi) => {
            const { segs, overflow } = layoutWeek(week, visible);
            return (
              <div key={wi} className="relative grid grid-cols-7 border-b border-line/60 last:border-0">
                {week.map((d, di) => {
                  const key = ymd(d);
                  const other = d.getMonth() !== cursor.getMonth();
                  const hol = HOLIDAYS[key];
                  const rts = withRoutines ? routinesOn(visRoutines, key) : [];
                  return (
                    <button key={key} onClick={() => setDayOpen(key)} className={cx('relative flex flex-col border-l border-line/60 px-0.5 pb-1 pt-1 text-left transition first:border-0 hover:bg-soft/60 md:px-1', withRoutines ? 'min-h-[132px] md:min-h-[156px]' : 'min-h-[96px] md:min-h-[124px]', other && 'bg-soft/40')}>
                      <div className="flex items-center gap-1 px-0.5">
                        <span className={cx('grid h-6 min-w-6 place-items-center rounded-full px-1 text-[13px] font-bold', key === today && 'bg-brand text-white', key !== today && (di === 0 || hol) && 'text-red-500', key !== today && di === 6 && !hol && 'text-blue-500', other && 'opacity-40')}>{d.getDate()}</span>
                        {hol && <span className={cx('truncate text-[10px] font-semibold text-red-500', other && 'opacity-40')}>{hol}</span>}
                      </div>
                      <div style={{ height: MAX_LANES * 20 + 4 }} className="shrink-0" />
                      {overflow[di] > 0 && <div className="px-1 text-[10px] font-bold text-sub">+{overflow[di]}</div>}
                      {rts.length > 0 && (
                        <div className="mt-auto flex flex-col gap-0.5">
                          {rts.slice(0, 3).map((r) => (
                            <div key={r.routine.id} className="flex items-center gap-0.5 truncate rounded-md border border-dashed px-0.5 text-[10px] font-semibold leading-[14px]" style={{ borderColor: r.routine.color + '99', color: r.routine.color }}>
                              <span>{r.routine.emoji}</span>
                              <span className="hidden truncate md:inline">{r.routine.title}</span>
                            </div>
                          ))}
                          {rts.length > 3 && <div className="text-[10px] text-sub">+{rts.length - 3}</div>}
                        </div>
                      )}
                    </button>
                  );
                })}
                {/* 일정 막대 */}
                <div className="pointer-events-none absolute inset-x-0 top-[30px]">
                  {segs.map((s) => {
                    const color = eventColor(s.ev, member);
                    const multi = s.ev.start !== s.ev.end;
                    const solid = multi || s.ev.allDay;
                    return (
                      <button
                        key={s.ev.id + wi}
                        onClick={() => setDetailId(s.ev.id)}
                        className="pointer-events-auto absolute flex h-[18px] items-center gap-1 overflow-hidden whitespace-nowrap px-[3px] text-[10.5px] font-semibold leading-none tracking-tight transition hover:brightness-95 md:px-1 md:text-[12px] md:tracking-normal"
                        style={{
                          top: s.lane * 20,
                          left: `calc(${(s.c0 / 7) * 100}% + ${s.startsHere ? 2 : 0}px)`,
                          width: `calc(${((s.c1 - s.c0 + 1) / 7) * 100}% - ${(s.startsHere ? 2 : 0) + (s.endsHere ? 2 : 0)}px)`,
                          background: solid ? color : color + '1f',
                          color: solid ? '#fff' : 'rgb(var(--ink))',
                          borderRadius: `${s.startsHere ? 6 : 0}px ${s.endsHere ? 6 : 0}px ${s.endsHere ? 6 : 0}px ${s.startsHere ? 6 : 0}px`,
                        }}
                      >
                        {!solid && <span className="hidden h-1.5 w-1.5 shrink-0 rounded-full md:block" style={{ background: color }} />}
                        <span className="overflow-hidden text-clip md:text-ellipsis">{s.ev.title}</span>
                        {s.ev.members.length > 1 && <span className="ml-auto hidden shrink-0 text-[10px] md:inline">{s.ev.members.map((m) => member(m).emoji).join('')}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <WeekAgenda weekStart={weekStart} events={visible} routines={withRoutines ? visRoutines : []} onEvent={(e) => setDetailId(e.id)} onAdd={(date) => setEdit({ date })} onRoutine={(id, date) => setRoutineDetail({ id, date })} />
      )}

      {/* 다가오는 일정 (월간 하단) */}
      {view === 'month' && <Upcoming events={visible} onPick={(e) => setDetailId(e.id)} />}

      {/* 모바일 플로팅 추가 버튼 */}
      <button onClick={() => setEdit({ date: today })} className="fixed bottom-24 right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-[0_10px_30px_-6px_rgb(var(--brand)/0.8)] transition active:scale-90 md:hidden" aria-label="일정 추가">
        <Plus size={28} />
      </button>

      {/* 날짜 시트 */}
      <Sheet open={!!dayOpen} onClose={() => setDayOpen(null)} title={dayOpen ? <span>{fmtMDW(dayOpen)} {HOLIDAYS[dayOpen] && <span className="ml-1 text-sm text-red-500">{HOLIDAYS[dayOpen]}</span>}</span> : ''} footer={<button className="btn-primary w-full" onClick={() => { setEdit({ date: dayOpen! }); setDayOpen(null); }}><Plus size={18} /> 이 날에 일정 추가</button>}>
        {dayOpen && <DayList date={dayOpen} events={visible} routines={visRoutines} onEvent={(e) => { setDayOpen(null); setDetailId(e.id); }} onRoutine={(id) => { setRoutineDetail({ id, date: dayOpen }); setDayOpen(null); }} />}
      </Sheet>

      <EventDetail ev={detail} onClose={() => setDetailId(null)} onEdit={(e) => { setDetailId(null); setEdit({ ev: e }); }} />
      <EventEditor open={!!edit} onClose={() => setEdit(null)} initial={edit?.ev ?? null} date={edit?.date} />
      <RoutineDetail inst={routineInst} onClose={() => setRoutineDetail(null)} onEdit={(r) => { setRoutineDetail(null); setRoutineEdit(r); }} />
      <RoutineEditor open={!!routineEdit} onClose={() => setRoutineEdit(null)} initial={routineEdit} />
    </div>
  );
}

export function EventRow({ e, onClick, showDate }: { e: CalEvent; onClick: () => void; showDate?: boolean }) {
  const { member } = useFamily();
  const color = eventColor(e, member);
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition hover:bg-soft">
      <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold">{e.title}</div>
        <div className="truncate text-[13px] text-sub">
          {showDate && `${fmtMDW(e.start)} · `}
          {CATEGORIES[e.category]?.emoji} {e.allDay ? (e.start === e.end ? '하루 종일' : `${diffDays(e.start, e.end) + 1}일간`) : timeLabel(e)}
          {e.place && ` · ${e.place}`}
        </div>
      </div>
      <AvatarStack ids={e.members} size={26} />
    </button>
  );
}

function DayList({ date, events, routines, onEvent, onRoutine }: { date: string; events: CalEvent[]; routines: Routine[]; onEvent: (e: CalEvent) => void; onRoutine: (id: string) => void }) {
  const list = eventsOn(events, date);
  const rts = routinesOn(routines, date, { includeCancelled: true });
  return (
    <div>
      {list.length === 0 && <Empty emoji="🌤️" title="일정이 없어요" desc="아래 버튼으로 추가해 보세요" />}
      <div className="space-y-1">{list.map((e) => <EventRow key={e.id} e={e} onClick={() => onEvent(e)} />)}</div>
      {rts.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5 text-sm font-bold text-sub"><Repeat size={14} /> 이 날의 주간 루틴</div>
          <div className="flex flex-wrap gap-2">
            {rts.map((r) => (
              <button key={r.routine.id} onClick={() => onRoutine(r.routine.id)} className={cx('rounded-2xl border border-dashed px-3 py-2 text-left text-sm', r.cancelled && 'line-through opacity-50')} style={{ borderColor: r.routine.color, background: r.routine.color + '10' }}>
                {r.routine.emoji} <b>{r.routine.title}</b> <span className="text-sub">{shortTime(r.startTime)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function WeekAgenda({ weekStart, events, routines, onEvent, onAdd, onRoutine }: { weekStart: Date; events: CalEvent[]; routines: Routine[]; onEvent: (e: CalEvent) => void; onAdd: (d: string) => void; onRoutine: (id: string, date: string) => void }) {
  const today = todayYmd();
  return (
    <div className="grid gap-3 md:grid-cols-7 md:gap-2">
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(weekStart, i);
        const key = ymd(d);
        const list = eventsOn(events, key);
        const rts = routinesOn(routines, key);
        const hol = HOLIDAYS[key];
        return (
          <div key={key} className={cx('card p-3 md:min-h-[300px]', key === today && 'ring-2 ring-brand')}>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-baseline gap-1.5">
                <span className={cx('text-xl font-extrabold', (i === 0 || hol) && 'text-red-500', i === 6 && !hol && 'text-blue-500')}>{d.getDate()}</span>
                <span className="text-sm font-semibold text-sub">{WEEK[i]}</span>
                {hol && <span className="text-[11px] font-semibold text-red-500">{hol}</span>}
              </div>
              <button className="icon-btn h-8 w-8" onClick={() => onAdd(key)} aria-label="추가"><Plus size={16} /></button>
            </div>
            <div className="space-y-1.5">
              {list.map((e) => <AgendaChip key={e.id} e={e} onClick={() => onEvent(e)} />)}
              {rts.map((r) => (
                <button key={r.routine.id} onClick={() => onRoutine(r.routine.id, key)} className="block w-full truncate rounded-xl border border-dashed px-2 py-1.5 text-left text-xs font-semibold" style={{ borderColor: r.routine.color + 'aa', color: r.routine.color }}>
                  {r.routine.emoji} {shortTime(r.startTime)} {r.routine.title}
                </button>
              ))}
              {list.length === 0 && rts.length === 0 && <div className="py-2 text-center text-xs text-sub/60">비어 있음</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AgendaChip({ e, onClick }: { e: CalEvent; onClick: () => void }) {
  const { member } = useFamily();
  const color = eventColor(e, member);
  return (
    <button onClick={onClick} className="block w-full rounded-xl px-2.5 py-2 text-left" style={{ background: color + '1a' }}>
      <div className="truncate text-[13px] font-bold" style={{ color }}>{e.title}</div>
      <div className="flex items-center justify-between text-[11px] text-sub">
        <span>{e.allDay ? '종일' : shortTime(e.startTime)}</span>
        <span>{e.members.map((m) => member(m).emoji).join('')}</span>
      </div>
    </button>
  );
}

function Upcoming({ events, onPick }: { events: CalEvent[]; onPick: (e: CalEvent) => void }) {
  const today = todayYmd();
  const list = events.filter((e) => e.end >= today).sort((a, b) => a.start.localeCompare(b.start) || (a.startTime ?? '').localeCompare(b.startTime ?? '')).slice(0, 6);
  if (!list.length) return null;
  return (
    <div className="card mt-5 p-4">
      <div className="section-title px-1">다가오는 일정</div>
      <div className="grid grid-cols-1 gap-1 md:grid-cols-2">{list.map((e) => <EventRow key={e.id} e={e} onClick={() => onPick(e)} showDate />)}</div>
    </div>
  );
}
