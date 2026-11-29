import { useEffect, useState } from 'react';
import { MapPin, Clock, Trash2, Pencil, Plus, Users, StickyNote, Check } from 'lucide-react';
import type { CalEvent, Category, CheckItem, MemberId } from '../data/types';
import { CATEGORIES } from '../data/types';
import { useFamily, toast } from '../data/store';
import { ops, uid } from '../data/backend';
import { Sheet, MemberPicker, Field, Toggle, Comments, AvatarStack, cx, ask } from './ui';
import { fmtMDW, fmtTime, diffDays, todayYmd } from '../lib/dates';

export function eventsOn(events: CalEvent[], date: string) {
  return events
    .filter((e) => e.start <= date && date <= e.end)
    .sort((a, b) => Number(!a.allDay) - Number(!b.allDay) || (a.startTime ?? '').localeCompare(b.startTime ?? ''));
}

export function eventColor(e: CalEvent, member: (id: MemberId) => { color: string }) {
  return member(e.members[0] ?? e.createdBy).color;
}

export function timeLabel(e: CalEvent) {
  if (e.allDay) return e.start === e.end ? '하루 종일' : `${fmtMDW(e.start)} ~ ${fmtMDW(e.end)}`;
  return `${fmtTime(e.startTime)}${e.endTime ? ` ~ ${fmtTime(e.endTime)}` : ''}`;
}

export function ddayLabel(date: string) {
  const n = diffDays(todayYmd(), date);
  return n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`;
}

const REMIND_OPTIONS: { value: number | undefined; label: string }[] = [
  { value: undefined, label: '기본 설정' },
  { value: -1, label: '알림 끔' },
  { value: 10, label: '10분 전' },
  { value: 30, label: '30분 전' },
  { value: 60, label: '1시간 전' },
  { value: 1440, label: '전날 저녁 8시' },
];

const REACTIONS = ['👍', '❤️', '🎉', '💪', '🥲', '😮'];

type Draft = Omit<CalEvent, 'id' | 'createdBy' | 'createdAt' | 'comments' | 'reactions'>;

export function EventEditor({ open, onClose, initial, date }: { open: boolean; onClose: () => void; initial?: CalEvent | null; date?: string }) {
  const { backend, me } = useFamily();
  const blank = (): Draft => ({ title: '', start: date ?? todayYmd(), end: date ?? todayYmd(), allDay: false, startTime: '15:00', endTime: '16:00', members: me ? [me.id] : [], category: 'family', place: '', memo: '', checklist: [], dday: false });
  const [d, setD] = useState<Draft>(blank);
  const [newItem, setNewItem] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setD(initial ? { ...initial, remind: initial.remind ?? undefined } : blank());
    setNewItem('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, date]);

  const up = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  const save = async () => {
    if (!d.title.trim()) return toast('제목을 적어주세요');
    if (d.end < d.start) return toast('끝나는 날이 시작보다 빨라요');
    if (!d.members.length) return toast('누구 일정인지 골라주세요');
    setBusy(true);
    const data = { ...d, title: d.title.trim(), remind: d.remind ?? null, ...(d.allDay ? { startTime: '', endTime: '' } : {}) };
    try {
      if (initial) await backend.update(`events/${initial.id}`, { ...data, updatedBy: me!.id, updatedAt: Date.now() });
      else await backend.add('events', { ...data, comments: [], reactions: {}, createdBy: me!.id, createdAt: Date.now() });
      toast(initial ? '일정을 고쳤어요' : '일정을 추가했어요 🗓️');
      onClose();
    } catch {
      toast('저장하지 못했어요. 인터넷을 확인해 주세요');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial ? '일정 고치기' : '새 일정'}
      footer={
        <button className="btn-primary w-full" onClick={save} disabled={busy}>
          {initial ? '저장하기' : '추가하기'}
        </button>
      }
    >
      <div className="space-y-4">
        <input className="input text-lg font-semibold" placeholder="무슨 일정인가요?" value={d.title} onChange={(e) => up({ title: e.target.value })} autoFocus={!initial} />
        <Field label="누구 일정인가요? (여러 명 가능)">
          <MemberPicker value={d.members} onChange={(members) => up({ members })} />
        </Field>
        <Field label="종류">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CATEGORIES) as Category[]).map((c) => (
              <button type="button" key={c} onClick={() => up({ category: c })} className={cx('chip', d.category === c ? 'border-ink bg-ink text-bg' : 'border-line')}>
                {CATEGORIES[c].emoji} {CATEGORIES[c].label}
              </button>
            ))}
          </div>
        </Field>
        <div className="rounded-3xl bg-soft p-4">
          <Toggle on={d.allDay} onChange={(allDay) => up({ allDay })} label="하루 종일" />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Field label="시작">
              <input type="date" className="input" value={d.start} onChange={(e) => up({ start: e.target.value, end: e.target.value > d.end ? e.target.value : d.end })} />
            </Field>
            <Field label="끝">
              <input type="date" className="input" value={d.end} min={d.start} onChange={(e) => up({ end: e.target.value })} />
            </Field>
            {!d.allDay && (
              <>
                <input type="time" className="input" value={d.startTime} onChange={(e) => up({ startTime: e.target.value })} />
                <input type="time" className="input" value={d.endTime} onChange={(e) => up({ endTime: e.target.value })} />
              </>
            )}
          </div>
        </div>
        <Field label="장소">
          <input className="input" placeholder="예: 학교 강당" value={d.place} onChange={(e) => up({ place: e.target.value })} />
        </Field>
        <Field label="메모">
          <textarea className="input min-h-[80px]" placeholder="함께 알아야 할 내용" value={d.memo} onChange={(e) => up({ memo: e.target.value })} />
        </Field>
        <Field label="준비물 체크리스트">
          <div className="space-y-2">
            {d.checklist.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-2xl bg-soft px-3 py-2">
                <span className="flex-1">{c.text}</span>
                <button type="button" className="text-sub" onClick={() => up({ checklist: d.checklist.filter((x) => x.id !== c.id) })}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                className="input py-2.5"
                placeholder="예: 체육복"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newItem.trim()) {
                    e.preventDefault();
                    up({ checklist: [...d.checklist, { id: uid(), text: newItem.trim(), done: false }] });
                    setNewItem('');
                  }
                }}
              />
              <button type="button" className="btn-soft shrink-0 px-3" onClick={() => { if (newItem.trim()) { up({ checklist: [...d.checklist, { id: uid(), text: newItem.trim(), done: false }] }); setNewItem(''); } }}>
                <Plus size={18} />
              </button>
            </div>
          </div>
        </Field>
        <Field label="🔔 알림 (이 일정에 함께하는 사람에게)">
          <div className="flex flex-wrap gap-2">
            {REMIND_OPTIONS.filter((o) => !d.allDay || o.value === undefined || o.value === -1 || o.value === 1440).map((o) => (
              <button type="button" key={String(o.value)} onClick={() => up({ remind: o.value })} className={cx('chip', (d.remind ?? undefined) === o.value ? 'border-ink bg-ink text-bg' : 'border-line')}>
                {o.label}
              </button>
            ))}
          </div>
        </Field>
        <div className="rounded-3xl bg-soft p-4">
          <Toggle on={!!d.dday} onChange={(dday) => up({ dday })} label="🎯 홈 화면에 D-day로 표시" />
        </div>
      </div>
    </Sheet>
  );
}

export function EventDetail({ ev, onClose, onEdit }: { ev: CalEvent | null; onClose: () => void; onEdit: (e: CalEvent) => void }) {
  const { backend, me, member } = useFamily();
  if (!ev) return null;
  const color = eventColor(ev, member);
  const path = `events/${ev.id}`;

  const toggleCheck = (c: CheckItem) => backend.update(path, { checklist: ev.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) });
  const react = (emoji: string) => {
    const has = ev.reactions?.[emoji]?.includes(me!.id);
    backend.update(path, { [`reactions.${emoji}`]: has ? ops.remove(me!.id) : ops.union(me!.id) });
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full" style={{ background: color }} />
          {CATEGORIES[ev.category]?.emoji} {CATEGORIES[ev.category]?.label}
        </span>
      }
    >
      <h2 className="text-2xl font-extrabold leading-snug">{ev.title}</h2>
      {ev.dday && <span className="mt-2 inline-block rounded-full bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand">{ddayLabel(ev.start)}</span>}
      <div className="mt-4 space-y-2.5 text-[15px]">
        <div className="flex items-center gap-3">
          <Clock size={18} className="text-sub" />
          <span>
            {fmtMDW(ev.start)}
            {ev.end !== ev.start && ` ~ ${fmtMDW(ev.end)}`}
            {!ev.allDay && <b className="ml-1.5">{timeLabel(ev)}</b>}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Users size={18} className="text-sub" />
          <AvatarStack ids={ev.members} size={26} />
          <span>{ev.members.map((m) => member(m).name).join(', ')}</span>
        </div>
        {ev.place && (
          <div className="flex items-center gap-3">
            <MapPin size={18} className="text-sub" />
            {ev.place}
          </div>
        )}
        {ev.memo && (
          <div className="flex gap-3">
            <StickyNote size={18} className="mt-0.5 shrink-0 text-sub" />
            <span className="whitespace-pre-wrap">{ev.memo}</span>
          </div>
        )}
      </div>

      {ev.checklist?.length > 0 && (
        <div className="mt-5 rounded-3xl bg-soft p-4">
          <div className="mb-2 text-sm font-bold">
            준비물 {ev.checklist.filter((c) => c.done).length}/{ev.checklist.length}
          </div>
          <div className="space-y-1.5">
            {ev.checklist.map((c) => (
              <button key={c.id} onClick={() => toggleCheck(c)} className="flex w-full items-center gap-3 text-left">
                <span className={cx('grid h-6 w-6 place-items-center rounded-lg border-2 transition', c.done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-line bg-card')}>{c.done && <Check size={14} strokeWidth={3} />}</span>
                <span className={cx(c.done && 'text-sub line-through')}>{c.text}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {REACTIONS.map((r) => {
          const who = ev.reactions?.[r] ?? [];
          const mine = who.includes(me!.id);
          return (
            <button key={r} onClick={() => react(r)} className={cx('chip', mine ? 'border-brand bg-brand/10' : 'border-line')}>
              <span className="text-lg">{r}</span>
              {who.length > 0 && <span className="text-xs">{who.map((w) => member(w).emoji).join('')}</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-6 border-t border-line pt-4">
        <div className="mb-3 text-sm font-bold">댓글 {ev.comments?.length || ''}</div>
        <Comments
          items={ev.comments ?? []}
          onAdd={(text) => backend.update(path, { comments: ops.union({ id: uid(), by: me!.id, text, at: Date.now() }) })}
          onDelete={(c) => backend.update(path, { comments: ops.remove(c) })}
        />
      </div>

      <div className="mt-5 flex items-center justify-between text-xs text-sub">
        <span>
          {member(ev.createdBy).name}님이 만듦{ev.updatedBy && ` · ${member(ev.updatedBy).name}님이 고침`}
        </span>
        <div className="flex gap-1">
          <button
            className="btn-ghost px-3 py-2 text-sm text-red-500"
            onClick={async () => {
              if (!ask('이 일정을 지울까요?')) return;
              await backend.remove(path);
              toast('일정을 지웠어요');
              onClose();
            }}
          >
            <Trash2 size={16} /> 삭제
          </button>
          <button className="btn-soft px-3 py-2 text-sm" onClick={() => onEdit(ev)}>
            <Pencil size={16} /> 고치기
          </button>
        </div>
      </div>
    </Sheet>
  );
}
