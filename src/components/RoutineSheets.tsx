import { useEffect, useState } from 'react';
import { MapPin, Clock, Phone, Backpack, Car, User, CalendarRange, Trash2, Pencil, Ban, RotateCcw, StickyNote } from 'lucide-react';
import type { MemberId, Routine } from '../data/types';
import { useFamily, toast } from '../data/store';
import { ops } from '../data/backend';
import { Sheet, MemberPicker, Field, cx, EmojiGrid, ask } from './ui';
import { WEEK, fmtMDW, fmtTime, fmtMD } from '../lib/dates';
import type { RoutineInstance } from '../lib/recurrence';

export const ROUTINE_COLORS = ['#F5A524', '#4C7DFF', '#EC4899', '#14B8A6', '#8B5CF6', '#06B6D4', '#EF4444', '#22B573', '#F97316', '#64748B'];
const ROUTINE_EMOJIS = '🏫 📘 ➗ 🎹 🎻 🏊 ⚽ 🥋 🤖 🎨 📝 🧮 🏀 🩰 🎤 🏋️ 🧘 💼 🚌 🍱'.split(' ');

type Draft = Omit<Routine, 'id' | 'createdBy' | 'createdAt' | 'exceptions'>;

export function RoutineEditor({ open, onClose, initial, member }: { open: boolean; onClose: () => void; initial?: Routine | null; member?: MemberId }) {
  const { backend, me } = useFamily();
  const blank = (): Draft => ({ title: '', emoji: '📘', color: ROUTINE_COLORS[1], member: member ?? 'son', days: [], startTime: '15:00', endTime: '16:00', place: '', teacher: '', phone: '', supplies: '', pickup: '', from: '', until: '', memo: '' });
  const [d, setD] = useState<Draft>(blank);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setD(initial ? { ...initial } : blank());
    setEmojiOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);
  const up = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  const save = async () => {
    if (!d.title.trim()) return toast('이름을 적어주세요 (예: 영어학원)');
    if (!d.days.length) return toast('요일을 하나 이상 골라주세요');
    if (d.endTime <= d.startTime) return toast('끝나는 시간이 시작보다 빨라요');
    setBusy(true);
    try {
      if (initial) await backend.update(`routines/${initial.id}`, { ...d, title: d.title.trim() });
      else await backend.add('routines', { ...d, title: d.title.trim(), exceptions: {}, createdBy: me!.id, createdAt: Date.now() });
      toast(initial ? '루틴을 고쳤어요' : '주간 루틴에 추가했어요 🔁');
      onClose();
    } catch {
      toast('저장하지 못했어요');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={initial ? '루틴 고치기' : '새 주간 루틴'} footer={<button className="btn-primary w-full" onClick={save} disabled={busy}>{initial ? '저장하기' : '추가하기'}</button>}>
      <div className="space-y-4">
        <div className="flex gap-2">
          <button type="button" onClick={() => setEmojiOpen(!emojiOpen)} className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl text-3xl" style={{ background: d.color + '22' }}>
            {d.emoji}
          </button>
          <input className="input text-lg font-semibold" placeholder="예: 영어학원, 피아노, 수영" value={d.title} onChange={(e) => up({ title: e.target.value })} />
        </div>
        {emojiOpen && (
          <div className="rounded-3xl bg-soft p-2">
            <EmojiGrid list={ROUTINE_EMOJIS} onPick={(emoji) => { up({ emoji }); setEmojiOpen(false); }} />
          </div>
        )}
        <Field label="색깔">
          <div className="flex flex-wrap gap-2">
            {ROUTINE_COLORS.map((c) => (
              <button type="button" key={c} onClick={() => up({ color: c })} className={cx('h-8 w-8 rounded-full transition', d.color === c && 'scale-110 ring-4 ring-offset-2 ring-offset-card')} style={{ background: c, ['--tw-ring-color' as string]: c + '55' }} />
            ))}
          </div>
        </Field>
        <Field label="누구의 루틴?">
          <MemberPicker multi={false} value={[d.member]} onChange={(v) => v[0] && up({ member: v[0] })} />
        </Field>
        <Field label="매주 무슨 요일?">
          <div className="grid grid-cols-7 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 0].map((w) => {
              const on = d.days.includes(w);
              return (
                <button type="button" key={w} onClick={() => up({ days: on ? d.days.filter((x) => x !== w) : [...d.days, w].sort() })} className={cx('aspect-square rounded-2xl text-[15px] font-bold transition active:scale-90', on ? 'text-white' : 'bg-soft', !on && w === 0 && 'text-red-500', !on && w === 6 && 'text-blue-500')} style={on ? { background: d.color } : undefined}>
                  {WEEK[w]}
                </button>
              );
            })}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="시작 시간"><input type="time" className="input" value={d.startTime} onChange={(e) => up({ startTime: e.target.value })} /></Field>
          <Field label="끝 시간"><input type="time" className="input" value={d.endTime} onChange={(e) => up({ endTime: e.target.value })} /></Field>
        </div>
        <Field label="장소"><input className="input" placeholder="예: 튼튼영어 (셔틀 탑승)" value={d.place} onChange={(e) => up({ place: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="선생님"><input className="input" placeholder="예: 김선생님" value={d.teacher} onChange={(e) => up({ teacher: e.target.value })} /></Field>
          <Field label="연락처"><input className="input" type="tel" placeholder="010-0000-0000" value={d.phone} onChange={(e) => up({ phone: e.target.value })} /></Field>
        </div>
        <Field label="준비물"><input className="input" placeholder="예: 수영복, 수경" value={d.supplies} onChange={(e) => up({ supplies: e.target.value })} /></Field>
        <Field label="픽업 담당">
          <MemberPicker multi={false} allowNone value={d.pickup ? [d.pickup] : []} onChange={(v) => up({ pickup: v[0] ?? '' })} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="언제부터 (선택)"><input type="date" className="input" value={d.from} onChange={(e) => up({ from: e.target.value })} /></Field>
          <Field label="언제까지 (선택)"><input type="date" className="input" value={d.until} onChange={(e) => up({ until: e.target.value })} /></Field>
        </div>
        <Field label="메모"><textarea className="input min-h-[70px]" value={d.memo} onChange={(e) => up({ memo: e.target.value })} /></Field>
      </div>
    </Sheet>
  );
}

/** 루틴 상세 + 이번 주(그 날짜만) 예외 처리 */
export function RoutineDetail({ inst, onClose, onEdit }: { inst: RoutineInstance | null; onClose: () => void; onEdit: (r: Routine) => void }) {
  const { backend, member } = useFamily();
  const [mode, setMode] = useState<'none' | 'change' | 'cancel'>('none');
  const [st, setSt] = useState('');
  const [et, setEt] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!inst) return;
    setMode('none');
    setSt(inst.startTime);
    setEt(inst.endTime);
    setNote(inst.exception?.note ?? '');
  }, [inst]);
  if (!inst) return null;
  const r = inst.routine;
  const path = `routines/${r.id}`;
  const key = `exceptions.${inst.date}`;

  const setException = async (ex: Record<string, string> | null) => {
    await backend.update(path, { [key]: ex ?? ops.del() });
    toast(ex ? (ex.type === 'cancel' ? `${fmtMD(inst.date)}은 쉬는 날로 표시했어요` : '이번 주만 시간을 바꿨어요') : '원래대로 되돌렸어요');
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={<span className="text-sub">주간 루틴</span>}>
      <div className="flex items-center gap-3">
        <div className="grid h-14 w-14 place-items-center rounded-2xl text-3xl" style={{ background: r.color + '22' }}>{r.emoji}</div>
        <div>
          <h2 className="text-2xl font-extrabold">{r.title}</h2>
          <div className="text-sm text-sub">매주 {[1, 2, 3, 4, 5, 6, 0].filter((w) => r.days.includes(w)).map((w) => WEEK[w]).join('·')} · {member(r.member).emoji} {member(r.member).name}</div>
        </div>
      </div>

      <div className="mt-4 rounded-3xl p-4" style={{ background: r.color + '14' }}>
        <div className="text-sm font-bold" style={{ color: r.color }}>{fmtMDW(inst.date)}</div>
        {inst.cancelled ? (
          <div className="mt-1 text-lg font-bold">🚫 이번 주는 쉬어요{inst.exception?.note && <span className="block text-sm font-medium text-sub">{inst.exception.note}</span>}</div>
        ) : (
          <div className="mt-1 text-lg font-bold">
            {fmtTime(inst.startTime)} ~ {fmtTime(inst.endTime)}
            {inst.exception?.type === 'change' && <span className="ml-2 rounded-full bg-amber-400/20 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">이번 주만 변경</span>}
            {inst.exception?.note && <span className="block text-sm font-medium text-sub">{inst.exception.note}</span>}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {inst.exception ? (
            <button className="btn-soft bg-card px-3 py-2 text-sm" onClick={() => setException(null)}><RotateCcw size={16} /> 원래대로</button>
          ) : (
            <>
              <button className="btn-soft bg-card px-3 py-2 text-sm" onClick={() => { setNote('휴강'); setMode(mode === 'cancel' ? 'none' : 'cancel'); }}><Ban size={16} /> 이번 주 쉬어요</button>
              <button className="btn-soft bg-card px-3 py-2 text-sm" onClick={() => setMode(mode === 'change' ? 'none' : 'change')}><Clock size={16} /> 이번 주만 시간 변경</button>
            </>
          )}
        </div>
        {mode === 'cancel' && (
          <div className="mt-3 space-y-2">
            <input className="input" placeholder="쉬는 이유 (예: 선생님 사정)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn-primary w-full" onClick={() => setException({ type: 'cancel', note })}>이번 주 쉬는 날로 표시</button>
          </div>
        )}
        {mode === 'change' && (
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input type="time" className="input" value={st} onChange={(e) => setSt(e.target.value)} />
              <input type="time" className="input" value={et} onChange={(e) => setEt(e.target.value)} />
            </div>
            <input className="input" placeholder="이유 (예: 보강 수업)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn-primary w-full" onClick={() => setException({ type: 'change', startTime: st, endTime: et, note })}>이번 주만 바꾸기</button>
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2.5 text-[15px]">
        <Row icon={Clock}>평소 {fmtTime(r.startTime)} ~ {fmtTime(r.endTime)}</Row>
        {r.place && <Row icon={MapPin}>{r.place}</Row>}
        {r.teacher && <Row icon={User}>{r.teacher}</Row>}
        {r.phone && <Row icon={Phone}><a className="font-semibold text-brand" href={`tel:${r.phone}`}>{r.phone}</a></Row>}
        {r.supplies && <Row icon={Backpack}>준비물: {r.supplies}</Row>}
        {r.pickup && <Row icon={Car}>픽업: {member(r.pickup).emoji} {member(r.pickup).name}</Row>}
        {(r.from || r.until) && <Row icon={CalendarRange}>{r.from ? fmtMD(r.from) : ''} ~ {r.until ? fmtMD(r.until) : ''}</Row>}
        {r.memo && <Row icon={StickyNote}>{r.memo}</Row>}
      </div>

      <div className="mt-6 flex justify-end gap-1">
        <button className="btn-ghost px-3 py-2 text-sm text-red-500" onClick={async () => { if (!ask(`'${r.title}' 루틴을 완전히 지울까요?`)) return; await backend.remove(path); toast('루틴을 지웠어요'); onClose(); }}>
          <Trash2 size={16} /> 루틴 삭제
        </button>
        <button className="btn-soft px-3 py-2 text-sm" onClick={() => onEdit(r)}><Pencil size={16} /> 고치기</button>
      </div>
    </Sheet>
  );
}

function Row({ icon: Icon, children }: { icon: typeof Clock; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icon size={18} className="mt-0.5 shrink-0 text-sub" />
      <span>{children}</span>
    </div>
  );
}
