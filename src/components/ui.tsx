import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Send, X } from 'lucide-react';
import type { Comment, Member, MemberId } from '../data/types';
import { relTime } from '../lib/dates';
import { useFamily } from '../data/store';

/** 확인 창 (미리보기 페이지에서는 확인 창이 막혀 있어 바로 진행) */
export function ask(msg: string): boolean {
  return import.meta.env.VITE_ARTIFACT ? true : window.confirm(msg);
}

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

export function Avatar({ m, size = 36, ring = false }: { m: Member; size?: number; ring?: boolean }) {
  return (
    <div
      className={cx('grid shrink-0 place-items-center rounded-full', ring && 'ring-2 ring-card')}
      style={{ width: size, height: size, background: m.color + '26', fontSize: size * 0.55 }}
      title={m.name}
    >
      <span style={{ lineHeight: 1 }}>{m.emoji}</span>
    </div>
  );
}

export function AvatarStack({ ids, size = 24 }: { ids: MemberId[]; size?: number }) {
  const { member } = useFamily();
  return (
    <div className="flex -space-x-1.5">
      {ids.map((id) => (
        <Avatar key={id} m={member(id)} size={size} ring />
      ))}
    </div>
  );
}

export function MemberPicker({ value, onChange, multi = true, allowNone = false }: { value: MemberId[]; onChange: (v: MemberId[]) => void; multi?: boolean; allowNone?: boolean }) {
  const { members } = useFamily();
  return (
    <div className="flex flex-wrap gap-2">
      {allowNone && (
        <button type="button" onClick={() => onChange([])} className={cx('chip', value.length === 0 ? 'border-ink bg-ink text-bg' : 'border-line text-sub')}>
          없음
        </button>
      )}
      {members.map((m) => {
        const on = value.includes(m.id);
        return (
          <button
            type="button"
            key={m.id}
            onClick={() => {
              if (!multi) onChange(on && allowNone ? [] : [m.id]);
              else onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id]);
            }}
            className="chip"
            style={on ? { background: m.color, borderColor: m.color, color: '#fff' } : { borderColor: 'rgb(var(--line))' }}
          >
            <span>{m.emoji}</span>
            {m.name}
          </button>
        );
      })}
    </div>
  );
}

/** 모바일: 아래에서 올라오는 시트 / PC: 가운데 모달 */
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
      <div className="animate-fade absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('relative flex max-h-[92dvh] w-full flex-col rounded-t-4xl bg-card shadow-pop animate-up md:animate-pop md:rounded-4xl', wide ? 'md:max-w-2xl' : 'md:max-w-lg')}>
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line md:hidden" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3 md:pt-5">
          <div className="text-lg font-bold">{title}</div>
          <button className="icon-btn -mr-2" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto overflow-x-hidden overscroll-contain px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-line px-5 py-3 pb-safe">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

const EMOJIS = '😀 😂 🥰 😎 🤩 🥳 😴 🤔 😭 🥲 😡 👍 👏 🙏 💪 ❤️ 🔥 ✨ 🎉 🎂 🎁 🍕 🍗 🍜 🍦 🍿 ☕ 🍰 ⚽ 🏀 🎮 🎹 🎨 📚 ✏️ 🏫 🚗 ✈️ 🏖️ ⛷️ 🐶 🐱 🦖 🐻 🐰 🌈 ☀️ 🌙 ⭐ 💯'.split(' ');
export const STICKERS = '🥳 😍 😎 🤣 😭 🙏 👍 💪 ❤️ 🎉 🍗 🍕 🍦 😴 🤗 🫡 👋 💯'.split(' ');

export function EmojiGrid({ onPick, list = EMOJIS, big }: { onPick: (e: string) => void; list?: string[]; big?: boolean }) {
  return (
    <div className={cx('grid gap-1', big ? 'grid-cols-6' : 'grid-cols-8')}>
      {list.map((e) => (
        <button type="button" key={e} onClick={() => onPick(e)} className={cx('grid aspect-square place-items-center rounded-2xl transition hover:bg-soft active:scale-90', big ? 'text-4xl' : 'text-2xl')}>
          {e}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex rounded-2xl bg-soft p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx('whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-semibold transition', value === o.value ? 'bg-card text-ink shadow-card' : 'text-sub')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ emoji, title, desc, action }: { emoji: string; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 text-5xl">{emoji}</div>
      <div className="font-bold">{title}</div>
      {desc && <div className="mt-1 text-sm text-sub">{desc}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        {sub && <div className="mb-0.5 text-sm font-medium text-sub">{sub}</div>}
        <h1 className="text-[26px] font-extrabold tracking-tight">{title}</h1>
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 py-1 text-left">
      <span className="text-[15px] font-medium">{label}</span>
      <span className={cx('relative h-7 w-12 shrink-0 rounded-full transition', on ? 'bg-brand' : 'bg-line')}>
        <span className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  );
}

/** 댓글 목록 + 입력 */

export function Comments({ items, onAdd, onDelete }: { items: Comment[]; onAdd: (text: string) => void; onDelete: (c: Comment) => void }) {
  const { member, me } = useFamily();
  const [text, setText] = useState('');
  return (
    <div>
      <div className="space-y-3">
        {items.map((c) => (
          <div key={c.id} className="flex gap-2.5">
            <Avatar m={member(c.by)} size={30} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-sub">
                <b className="text-ink">{member(c.by).name}</b>
                {relTime(c.at)}
                {c.by === me?.id && (
                  <button className="ml-auto text-sub/70 hover:text-red-500" onClick={() => onDelete(c)}>
                    삭제
                  </button>
                )}
              </div>
              <div className="mt-0.5 whitespace-pre-wrap break-words text-[15px]">{c.text}</div>
            </div>
          </div>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onAdd(text.trim());
          setText('');
        }}
      >
        <input className="input py-2.5" placeholder="댓글 달기…" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-primary shrink-0 px-3.5" aria-label="댓글 보내기">
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
