import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, MapPin, Car, AlertTriangle } from 'lucide-react';
import { useCollection, useFamily } from '../data/store';
import type { MemberId, Routine } from '../data/types';
import { PageHeader, Segmented, Empty, cx, Avatar } from '../components/ui';
import { RoutineDetail, RoutineEditor } from '../components/RoutineSheets';
import { routinesOn, type RoutineInstance } from '../lib/recurrence';
import { WEEK, addDays, routineWeekStart, fmtDot, ymd, todayYmd, toMin, shortTime, parseYmd } from '../lib/dates';

type Who = MemberId | 'all';

function useIsDesktop() {
  const q = '(min-width: 768px)';
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const f = () => setM(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return m;
}

export default function Routines() {
  const { member, members } = useFamily();
  const { rows: all, loading } = useCollection<Routine>('routines');
  const [who, setWho] = useState<Who>('son');
  const [weekStart, setWeekStart] = useState(() => routineWeekStart());
  const desktop = useIsDesktop();
  // PC는 한 주 표, 휴대폰은 하루씩으로 시작 (둘 다 바꿀 수 있음)
  const [view, setView] = useState<'day' | 'grid'>(() => (matchMedia('(min-width: 768px)').matches ? 'grid' : 'day'));
  const [day, setDay] = useState(() => (new Date().getDay() === 0 ? ymd(routineWeekStart()) : todayYmd()));
  const [detail, setDetail] = useState<{ id: string; date: string } | null>(null);
  const [edit, setEdit] = useState<Routine | null | 'new'>(null);

  const routines = useMemo(() => all.filter((r) => who === 'all' || r.member === who), [all, who]);
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => ymd(addDays(weekStart, i))), [weekStart]);
  const byDay = useMemo(() => dates.map((d) => routinesOn(routines, d, { includeCancelled: true })), [dates, routines]);
  const changes = byDay.flat().filter((i) => i.exception);
  const isThisWeek = dates[0] === ymd(routineWeekStart());

  useEffect(() => {
    if (!dates.includes(day)) setDay(dates.includes(todayYmd()) ? todayYmd() : dates[0]);
  }, [dates, day, isThisWeek]);

  const detailInst = useMemo(() => {
    if (!detail) return null;
    const r = all.find((x) => x.id === detail.id);
    if (!r) return null;
    return routinesOn([r], detail.date, { includeCancelled: true })[0] ?? null;
  }, [detail, all]);

  const showGrid = view === 'grid';
  const weekLabel = `${fmtDot(dates[0])} ~ ${fmtDot(dates[6])}`;

  return (
    <div className="animate-rise">
      <PageHeader
        sub="매주 반복되는 학교 · 학원 · 운동"
        title="주간 루틴 🔁"
        right={
          <button className="btn-primary px-3.5 py-2.5" onClick={() => setEdit('new')}>
            <Plus size={18} /> <span className="hidden sm:inline">루틴 추가</span>
          </button>
        }
      />

      {/* 사람 탭 */}
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
        {[...members.filter((m) => m.id === 'son'), ...members.filter((m) => m.id !== 'son')].map((m) => (
          <button key={m.id} onClick={() => setWho(m.id)} className="chip shrink-0 py-2" style={who === m.id ? { background: m.color, borderColor: m.color, color: '#fff' } : { borderColor: 'rgb(var(--line))' }}>
            <span className="text-lg">{m.emoji}</span> {m.name}
            <span className="text-xs opacity-75">{all.filter((r) => r.member === m.id).length}</span>
          </button>
        ))}
        <button onClick={() => setWho('all')} className={cx('chip shrink-0 py-2', who === 'all' ? 'border-ink bg-ink text-bg' : 'border-line')}>
          👨‍👩‍👦 전체
        </button>
      </div>

      {/* 주 이동 */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button className="icon-btn" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="지난 주"><ChevronLeft size={20} /></button>
          <div className="min-w-[110px] whitespace-nowrap text-center">
            <div className="text-[15px] font-bold">{weekLabel}</div>
            <div className="text-xs text-sub">{isThisWeek ? (new Date().getDay() === 0 ? '다가오는 주' : '이번 주') : '다른 주'}</div>
          </div>
          <button className="icon-btn" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="다음 주"><ChevronRight size={20} /></button>
          {!isThisWeek && (
            <button className="btn-soft ml-1 px-3 py-1.5 text-sm" onClick={() => setWeekStart(routineWeekStart())}>이번 주</button>
          )}
        </div>
        {<Segmented value={view} onChange={setView} options={[{ value: 'day', label: '하루씩' }, { value: 'grid', label: '한 주 표' }]} />}
      </div>

      {/* 이번 주 변경 알림 */}
      {changes.length > 0 && (
        <div className="mb-4 rounded-3xl border border-amber-300/60 bg-amber-50 p-4 dark:border-amber-400/20 dark:bg-amber-400/10">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-200"><AlertTriangle size={16} /> 이 주에 달라지는 것 {changes.length}건</div>
          <div className="flex flex-wrap gap-2">
            {changes.map((c) => (
              <button key={c.routine.id + c.date} onClick={() => setDetail({ id: c.routine.id, date: c.date })} className="rounded-2xl bg-card px-3 py-2 text-left text-sm shadow-card">
                <b>{WEEK[parseYmd(c.date).getDay()]}</b> {c.routine.emoji} {c.routine.title} ·{' '}
                {c.cancelled ? <span className="font-semibold text-red-500">휴강</span> : <span className="font-semibold text-amber-600">{shortTime(c.startTime)} 시작</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {!loading && routines.length === 0 ? (
        <div className="card">
          <Empty emoji="🗓️" title="아직 등록된 루틴이 없어요" desc="학원, 방과후, 운동처럼 매주 하는 일을 추가해 보세요" action={<button className="btn-primary" onClick={() => setEdit('new')}><Plus size={18} /> 첫 루틴 추가</button>} />
        </div>
      ) : showGrid ? (
        <WeekGrid dates={dates} byDay={byDay} compact={!desktop} onPick={(i) => setDetail({ id: i.routine.id, date: i.date })} showMember={who === 'all'} />
      ) : (
        <div className="max-w-3xl">
          <DayView dates={dates} day={day} setDay={setDay} byDay={byDay} onPick={(i) => setDetail({ id: i.routine.id, date: i.date })} showMember={who === 'all'} />
        </div>
      )}

      {/* 루틴 목록 */}
      {routines.length > 0 && (
        <div className="mt-8">
          <div className="section-title">
            {who === 'all' ? '모든 루틴' : `${member(who).name}의 루틴`} <span className="text-sm font-medium text-sub">{routines.length}개</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[...routines].sort((a, b) => toMin(a.startTime) - toMin(b.startTime)).map((r) => (
              <button key={r.id} onClick={() => setEdit(r)} className="card flex items-center gap-3 p-3.5 text-left transition hover:-translate-y-0.5">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-2xl" style={{ background: r.color + '22' }}>{r.emoji}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{r.title}</div>
                  <div className="text-xs text-sub">{shortTime(r.startTime)}–{shortTime(r.endTime)}</div>
                  <div className="mt-1 flex gap-0.5">
                    {[1, 2, 3, 4, 5, 6, 0].map((w) => (
                      <span key={w} className={cx('grid h-5 w-5 place-items-center rounded-md text-[10px] font-bold', r.days.includes(w) ? 'text-white' : 'bg-soft text-sub/60')} style={r.days.includes(w) ? { background: r.color } : undefined}>{WEEK[w]}</span>
                    ))}
                  </div>
                </div>
                {who === 'all' && <Avatar m={member(r.member)} size={28} />}
              </button>
            ))}
          </div>
        </div>
      )}

      <RoutineDetail inst={detailInst} onClose={() => setDetail(null)} onEdit={(r) => { setDetail(null); setEdit(r); }} />
      <RoutineEditor open={edit !== null} onClose={() => setEdit(null)} initial={edit === 'new' ? null : edit} member={who === 'all' ? 'son' : who} />
    </div>
  );
}

function DayView({ dates, day, setDay, byDay, onPick, showMember }: { dates: string[]; day: string; setDay: (d: string) => void; byDay: RoutineInstance[][]; onPick: (i: RoutineInstance) => void; showMember: boolean }) {
  const { member } = useFamily();
  const idx = Math.max(0, dates.indexOf(day));
  const list = byDay[idx] ?? [];
  const today = todayYmd();
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  return (
    <div>
      <div className="mb-4 grid grid-cols-7 gap-1.5">
        {dates.map((d, i) => {
          const dt = parseYmd(d);
          const on = d === day;
          return (
            <button key={d} onClick={() => setDay(d)} className={cx('flex flex-col items-center rounded-2xl py-2 transition', on ? 'bg-ink text-bg shadow-card' : 'bg-card')}>
              <span className={cx('text-[11px] font-semibold', !on && dt.getDay() === 0 && 'text-red-500', !on && dt.getDay() === 6 && 'text-blue-500', !on && 'text-sub')}>{WEEK[dt.getDay()]}</span>
              <span className="text-lg font-bold">{dt.getDate()}</span>
              <span className="mt-0.5 flex h-1.5 gap-0.5">
                {byDay[i].filter((x) => !x.cancelled).slice(0, 4).map((x) => <span key={x.routine.id} className="h-1.5 w-1.5 rounded-full" style={{ background: x.routine.color }} />)}
              </span>
              {d === today && <span className={cx('mt-0.5 text-[9px] font-bold', on ? 'text-bg' : 'text-brand')}>오늘</span>}
            </button>
          );
        })}
      </div>
      {list.length === 0 ? (
        <div className="card"><Empty emoji="😌" title="이 날은 루틴이 없어요" desc="자유 시간!" /></div>
      ) : (
        <div className="relative space-y-3 pl-[72px]">
          <div className="absolute bottom-3 left-[53px] top-3 w-0.5 rounded-full bg-line" />
          {list.map((i) => {
            const live = day === today && !i.cancelled && toMin(i.startTime) <= nowMin && nowMin < toMin(i.endTime);
            return (
              <div key={i.routine.id} className="relative">
                <div className="absolute -left-[72px] top-3.5 w-[42px] text-right text-[13px] font-bold tabular-nums text-sub">{shortTime(i.startTime)}</div>
                <span className={cx('absolute -left-[24px] top-4 h-3 w-3 rounded-full ring-4 ring-bg', live && 'animate-pulse')} style={{ background: i.cancelled ? 'rgb(var(--line))' : i.routine.color }} />
                <button onClick={() => onPick(i)} className={cx('card w-full overflow-hidden p-4 text-left transition active:scale-[0.99]', i.cancelled && 'opacity-60')} style={{ borderLeft: `5px solid ${i.routine.color}` }}>
                  <div className="flex items-start gap-3">
                    <span className="text-3xl">{i.routine.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cx('text-[17px] font-bold', i.cancelled && 'line-through')}>{i.routine.title}</span>
                        {live && <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">지금 하는 중</span>}
                        {i.cancelled && <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-bold text-red-500">이번 주 휴강</span>}
                        {i.exception?.type === 'change' && <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">시간 변경</span>}
                      </div>
                      <div className="mt-0.5 text-sm text-sub">{shortTime(i.startTime)} – {shortTime(i.endTime)} · {toMin(i.endTime) - toMin(i.startTime)}분</div>
                      {i.exception?.note && <div className="mt-1 text-sm font-medium text-amber-700 dark:text-amber-300">💬 {i.exception.note}</div>}
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-sub">
                        {i.routine.place && <span className="flex items-center gap-1"><MapPin size={13} />{i.routine.place}</span>}
                        {i.routine.pickup && <span className="flex items-center gap-1"><Car size={13} />{member(i.routine.pickup).name} 픽업</span>}
                        {i.routine.supplies && <span>🎒 {i.routine.supplies}</span>}
                      </div>
                    </div>
                    {showMember && <Avatar m={member(i.routine.member)} size={28} />}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function WeekGrid({ dates, byDay, onPick, compact, showMember }: { dates: string[]; byDay: RoutineInstance[][]; onPick: (i: RoutineInstance) => void; compact: boolean; showMember: boolean }) {
  const { member } = useFamily();
  const flat = byDay.flat();
  const minH = flat.length ? Math.max(6, Math.floor(Math.min(...flat.map((i) => toMin(i.startTime))) / 60)) : 8;
  const maxH = flat.length ? Math.min(24, Math.ceil(Math.max(...flat.map((i) => toMin(i.endTime))) / 60)) : 20;
  const hours = Array.from({ length: maxH - minH }, (_, i) => minH + i);
  const PX = compact ? 44 : 56; // 1시간 높이
  const today = todayYmd();
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="card overflow-hidden p-0">
      <div className="grid border-b border-line" style={{ gridTemplateColumns: `${compact ? 30 : 52}px repeat(7, minmax(0, 1fr))` }}>
        <div />
        {dates.map((d) => {
          const dt = parseYmd(d);
          const isT = d === today;
          return (
            <div key={d} className={cx('py-2.5 text-center', isT && 'bg-brand/5')}>
              <div className={cx('text-xs font-semibold', dt.getDay() === 0 ? 'text-red-500' : dt.getDay() === 6 ? 'text-blue-500' : 'text-sub')}>{WEEK[dt.getDay()]}</div>
              <div className={cx('mx-auto mt-0.5 grid h-7 w-7 place-items-center rounded-full text-sm font-bold', isT && 'bg-brand text-white')}>{dt.getDate()}</div>
            </div>
          );
        })}
      </div>
      <div className="relative grid" style={{ gridTemplateColumns: `${compact ? 30 : 52}px repeat(7, minmax(0, 1fr))` }}>
        <div>
          {hours.map((h) => (
            <div key={h} className="relative border-b border-line/50 text-right" style={{ height: PX }}>
              <span className="absolute -top-2 right-1.5 text-[10px] font-semibold tabular-nums text-sub">{compact ? h : `${h}:00`}</span>
            </div>
          ))}
        </div>
        {byDay.map((list, di) => {
          // 겹치는 루틴끼리만 나란히 배치 (겹치는 묶음마다 칸 수 계산)
          const placed: { i: RoutineInstance; lane: number; cols: number }[] = [];
          let cluster: typeof placed = [];
          let lanes: number[] = [];
          let clusterEnd = -1;
          const flush = () => { cluster.forEach((c) => (c.cols = lanes.length)); cluster = []; lanes = []; };
          for (const i of list) {
            const s = toMin(i.startTime);
            if (s >= clusterEnd) flush();
            let lane = lanes.findIndex((end) => end <= s);
            if (lane === -1) { lane = lanes.length; lanes.push(0); }
            lanes[lane] = toMin(i.endTime);
            clusterEnd = Math.max(clusterEnd, toMin(i.endTime));
            const item = { i, lane, cols: 1 };
            cluster.push(item);
            placed.push(item);
          }
          flush();
          return (
            <div key={di} className={cx('relative border-l border-line/50', dates[di] === today && 'bg-brand/[0.03]')}>
              {hours.map((h) => <div key={h} className="border-b border-line/50" style={{ height: PX }} />)}
              {placed.map(({ i, lane, cols: laneCount }) => {
                const top = ((toMin(i.startTime) - minH * 60) / 60) * PX;
                const height = Math.max(22, ((toMin(i.endTime) - toMin(i.startTime)) / 60) * PX - 3);
                return (
                  <button
                    key={i.routine.id}
                    onClick={() => onPick(i)}
                    className={cx('absolute flex flex-col justify-start overflow-hidden rounded-xl text-left transition hover:z-10 hover:shadow-pop', i.cancelled && 'striped opacity-60')}
                    style={{ top: top + 1, height, left: `calc(${(lane / laneCount) * 100}% + 2px)`, width: `calc(${100 / laneCount}% - 4px)`, background: i.routine.color + (i.cancelled ? '22' : '26'), borderLeft: `3px solid ${i.routine.color}` }}
                    title={`${i.routine.title} ${shortTime(i.startTime)}–${shortTime(i.endTime)}`}
                  >
                    <div className={cx('w-full px-1.5 py-1', compact && 'px-0.5 text-center')}>
                      <div className={cx(compact ? 'text-base leading-tight' : 'text-[13px] font-bold leading-tight', i.cancelled && 'line-through')}>
                        {compact ? i.routine.emoji : <>{i.routine.emoji} {i.routine.title}</>}
                      </div>
                      {!compact && height > 40 && <div className="mt-0.5 text-[11px] font-medium text-sub">{shortTime(i.startTime)}–{shortTime(i.endTime)}</div>}
                      {!compact && showMember && height > 58 && <div className="mt-0.5 text-[11px]">{member(i.routine.member).emoji}</div>}
                      {i.exception?.type === 'change' && <div className="text-[10px] font-bold text-amber-600">{compact ? '⏰' : '시간 변경'}</div>}
                      {i.cancelled && <div className="text-[10px] font-bold text-red-500">휴강</div>}
                    </div>
                  </button>
                );
              })}
              {dates[di] === today && nowMin >= minH * 60 && nowMin <= maxH * 60 && (
                <div className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-brand" style={{ top: ((nowMin - minH * 60) / 60) * PX }}>
                  <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-brand" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
