import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ImagePlus, Send, Smile, Trash2 } from 'lucide-react';
import { useCollection, useFamily, toast } from '../data/store';
import type { Message, MemberId } from '../data/types';
import { Avatar, EmojiGrid, STICKERS, cx, ask } from '../components/ui';
import { Lightbox } from '../components/Lightbox';
import { savePhoto, deletePhotoData } from '../lib/photoStore';
import { clock, ymd, fmtMDW } from '../lib/dates';
import { isDemo } from '../lib/backend';

export default function Chat() {
  const { backend, me, member, members, family } = useFamily();
  const { rows } = useCollection<Message>('messages', { orderBy: ['at', 'desc'], limit: 300 });
  const { rows: reads } = useCollection<{ id: MemberId; chat: number }>('reads');
  const [text, setText] = useState('');
  const [stickers, setStickers] = useState(false);
  const [sending, setSending] = useState(false);
  const [view, setView] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const msgs = useMemo(() => [...rows].reverse(), [rows]);
  const photos = useMemo(() => msgs.filter((m) => m.photo).map((m) => ({ ...m.photo!, id: m.id })), [msgs]);

  // 읽음 처리
  const lastAt = msgs[msgs.length - 1]?.at ?? 0;
  useEffect(() => {
    if (!me || !lastAt) return;
    const mine = reads.find((r) => r.id === me.id)?.chat ?? 0;
    if (lastAt > mine) backend.set(`reads/${me.id}`, { chat: lastAt });
  }, [lastAt, me, backend, reads]);

  useLayoutEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs.length]);

  const send = async (data: Partial<Message>) => {
    await backend.add('messages', { by: me!.id, at: Date.now(), ...data });
  };

  const submit = async () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    inputRef.current?.focus();
    await send({ text: t });
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setSending(true);
    try {
      for (const f of Array.from(files).slice(0, 10)) {
        const ref = await savePhoto(backend, f);
        await send({ photo: { thumb: ref.thumb, fullId: ref.fullId, fullUrl: ref.fullUrl, w: ref.w, h: ref.h } });
      }
    } catch (e) {
      toast((e as Error).message || '사진을 보내지 못했어요');
    } finally {
      setSending(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const unreadCount = (m: Message) => members.filter((x) => x.id !== m.by && (reads.find((r) => r.id === x.id)?.chat ?? 0) < m.at).length;

  return (
    <div className="mx-auto flex h-[100dvh] max-w-3xl flex-col bg-bg md:border-x md:border-line/60">
      {/* 헤더 */}
      <header className="pt-safe z-10 border-b border-line/70 bg-card/85 backdrop-blur-md">
        <div className="flex h-14 items-center gap-2 px-2">
          <Link to="/" className="icon-btn md:hidden" aria-label="뒤로"><ChevronLeft size={24} /></Link>
          <div className="flex -space-x-2 pl-2">{members.map((m) => <Avatar key={m.id} m={m} size={32} ring />)}</div>
          <div className="min-w-0 pl-1">
            <div className="truncate font-bold">{family?.familyName ?? '우리집'} 가족 대화방</div>
            <div className="text-xs text-sub">{members.map((m) => m.name).join(', ')}</div>
          </div>
        </div>
        {isDemo && <div className="bg-amber-100 py-1 text-center text-[12px] font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">데모 모드 · 이 기기에서만 보여요</div>}
      </header>

      {/* 메시지 */}
      <div className="flex-1 overflow-y-auto px-3 py-4" onClick={() => setStickers(false)}>
        {msgs.length === 0 && <div className="py-20 text-center text-sub"><div className="mb-2 text-5xl">💬</div>가족에게 첫 인사를 보내보세요!</div>}
        {msgs.map((m, i) => {
          const prev = msgs[i - 1];
          const next = msgs[i + 1];
          const newDay = !prev || ymd(new Date(prev.at)) !== ymd(new Date(m.at));
          const mine = m.by === me?.id;
          const groupStart = newDay || prev?.by !== m.by || m.at - prev.at > 5 * 60_000;
          const groupEnd = !next || next.by !== m.by || next.at - m.at > 5 * 60_000 || ymd(new Date(next.at)) !== ymd(new Date(m.at));
          const who = member(m.by);
          const unread = mine ? unreadCount(m) : 0;
          return (
            <div key={m.id}>
              {newDay && (
                <div className="my-4 flex justify-center">
                  <span className="rounded-full bg-soft px-3 py-1 text-xs font-semibold text-sub">{fmtMDW(ymd(new Date(m.at)))}</span>
                </div>
              )}
              <div className={cx('group flex items-end gap-2', mine ? 'flex-row-reverse' : '', groupStart ? 'mt-3' : 'mt-1')}>
                {!mine && <div className="w-9 shrink-0">{groupStart && <Avatar m={who} size={36} />}</div>}
                <div className={cx('flex max-w-[75%] flex-col', mine ? 'items-end' : 'items-start')}>
                  {!mine && groupStart && <div className="mb-1 ml-1 text-xs font-semibold text-sub">{who.name}</div>}
                  <div className={cx('flex items-end gap-1.5', mine && 'flex-row-reverse')}>
                    {m.sticker ? (
                      <div className="animate-pop text-6xl leading-none">{m.sticker}</div>
                    ) : m.photo ? (
                      <button onClick={() => setView(photos.findIndex((p) => p.id === m.id))} className="overflow-hidden rounded-3xl bg-soft">
                        <img src={m.photo.thumb} alt="" className="max-h-72 w-56 object-cover" style={{ aspectRatio: `${m.photo.w}/${m.photo.h}` }} />
                      </button>
                    ) : (
                      <div className={cx('whitespace-pre-wrap break-words px-4 py-2.5 text-[15px] leading-relaxed', mine ? 'rounded-[22px] rounded-br-md text-white' : 'rounded-[22px] rounded-bl-md bg-card shadow-card')} style={mine ? { background: me!.color } : undefined}>
                        {m.text}
                      </div>
                    )}
                    <div className={cx('flex shrink-0 flex-col pb-0.5 text-[10px] text-sub', mine ? 'items-end' : 'items-start')}>
                      {mine && unread > 0 && <span className="font-bold text-brand">{unread}</span>}
                      {groupEnd && <span>{clock(m.at)}</span>}
                    </div>
                    {mine && (
                      <button
                        className="hidden shrink-0 self-center text-sub/50 hover:text-red-500 group-hover:block"
                        onClick={async () => {
                          if (!ask('메시지를 지울까요?')) return;
                          if (m.photo) await deletePhotoData(backend, m.photo);
                          await backend.remove(`messages/${m.id}`);
                        }}
                        aria-label="삭제"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {sending && <div className="mt-3 text-right text-xs text-sub">사진 보내는 중… 📤</div>}
        <div ref={endRef} />
      </div>

      {/* 스티커 */}
      {stickers && (
        <div className="animate-up border-t border-line bg-card p-3">
          <div className="mb-2 text-xs font-semibold text-sub">크게 보내는 스티커</div>
          <EmojiGrid big list={STICKERS} onPick={(s) => { send({ sticker: s }); setStickers(false); }} />
        </div>
      )}

      {/* 입력창 */}
      <div className="pb-safe border-t border-line/70 bg-card/90 backdrop-blur-md">
        <div className="flex items-end gap-1.5 p-2">
          <button className="icon-btn h-11 w-11 shrink-0" onClick={() => fileRef.current?.click()} aria-label="사진"><ImagePlus size={22} /></button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          <button className={cx('icon-btn h-11 w-11 shrink-0', stickers && 'bg-soft text-brand')} onClick={() => setStickers(!stickers)} aria-label="스티커"><Smile size={22} /></button>
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="메시지 보내기"
            className="max-h-32 min-h-[44px] flex-1 resize-none rounded-[22px] bg-soft px-4 py-2.5 outline-none"
          />
          <button onClick={submit} disabled={!text.trim()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white transition active:scale-90 disabled:opacity-40" aria-label="보내기"><Send size={19} /></button>
        </div>
      </div>

      {view !== null && view >= 0 && <Lightbox items={photos} index={view} onIndex={setView} onClose={() => setView(null)} />}
    </div>
  );
}
