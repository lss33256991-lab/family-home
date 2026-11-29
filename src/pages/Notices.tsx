import { useEffect, useState } from 'react';
import { Plus, Pin, Trash2, Pencil, CheckCircle2, MessageSquare } from 'lucide-react';
import { useCollection, useFamily, toast } from '../data/store';
import type { Notice } from '../data/types';
import { ops, uid } from '../data/backend';
import { PageHeader, Sheet, Field, Toggle, Comments, Avatar, Empty, cx, EmojiGrid, ask } from '../components/ui';
import { relTime } from '../lib/dates';

export default function Notices() {
  const { backend, me, member, members } = useFamily();
  const { rows, loading } = useCollection<Notice>('notices');
  const [openId, setOpenId] = useState<string | null>(null);
  const [edit, setEdit] = useState<Notice | null | 'new'>(null);
  const list = [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at);
  const open = rows.find((n) => n.id === openId) ?? null;

  useEffect(() => {
    if (open && !open.readBy?.includes(me!.id)) backend.update(`notices/${open.id}`, { readBy: ops.union(me!.id) });
  }, [open, backend, me]);

  return (
    <div className="animate-rise">
      <PageHeader sub="가족 모두 꼭 알아야 할 이야기" title="공지 📢" right={<button className="btn-primary px-3.5 py-2.5" onClick={() => setEdit('new')}><Plus size={18} /> 공지 쓰기</button>} />
      {!loading && list.length === 0 && <div className="card"><Empty emoji="📭" title="아직 공지가 없어요" desc="용돈 규칙, 학원 변경 같은 내용을 남겨보세요" /></div>}
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((n) => {
          const unread = !n.readBy?.includes(me!.id);
          return (
            <button key={n.id} onClick={() => setOpenId(n.id)} className={cx('card relative p-5 text-left transition hover:-translate-y-0.5', n.important && 'ring-2 ring-brand/40')}>
              <div className="flex items-start gap-3">
                <div className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl', n.important ? 'bg-brand/15' : 'bg-soft')}>{n.emoji ?? '📌'}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {n.pinned && <Pin size={14} className="shrink-0 text-brand" />}
                    {n.important && <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white">중요</span>}
                    <span className="truncate text-[17px] font-bold">{n.title}</span>
                    {unread && <span className="ml-auto h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />}
                  </div>
                  <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-sub">{n.body}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-sub">
                    <Avatar m={member(n.by)} size={20} /> {member(n.by).name} · {relTime(n.at)}
                    <span className="ml-auto flex items-center gap-2">
                      {n.comments?.length > 0 && <span className="flex items-center gap-0.5"><MessageSquare size={13} />{n.comments.length}</span>}
                      <span className="flex items-center gap-0.5"><CheckCircle2 size={13} />{n.readBy?.length ?? 0}/{members.length}</span>
                    </span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <Sheet open={!!open} onClose={() => setOpenId(null)} title={open && <span className="flex items-center gap-2">{open.pinned && <Pin size={16} className="text-brand" />}{open.important ? <span className="text-brand">중요 공지</span> : '공지'}</span>}>
        {open && (
          <div>
            <div className="text-4xl">{open.emoji ?? '📌'}</div>
            <h2 className="mt-2 text-2xl font-extrabold">{open.title}</h2>
            <div className="mt-2 flex items-center gap-2 text-sm text-sub"><Avatar m={member(open.by)} size={22} />{member(open.by).name} · {relTime(open.at)}</div>
            <p className="mt-4 whitespace-pre-wrap text-[16px] leading-relaxed">{open.body}</p>
            <div className="mt-5 rounded-3xl bg-soft p-4">
              <div className="mb-2 text-sm font-bold">확인했어요 ✅</div>
              <div className="flex gap-3">
                {members.map((m) => {
                  const ok = open.readBy?.includes(m.id);
                  return (
                    <div key={m.id} className={cx('flex flex-col items-center gap-1 text-xs font-semibold', !ok && 'opacity-35 grayscale')}>
                      <Avatar m={m} size={38} />
                      {m.name}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-5 border-t border-line pt-4">
              <div className="mb-3 text-sm font-bold">댓글 {open.comments?.length || ''}</div>
              <Comments items={open.comments ?? []} onAdd={(text) => backend.update(`notices/${open.id}`, { comments: ops.union({ id: uid(), by: me!.id, text, at: Date.now() }) })} onDelete={(c) => backend.update(`notices/${open.id}`, { comments: ops.remove(c) })} />
            </div>
            <div className="mt-5 flex justify-end gap-1">
              <button className="btn-ghost px-3 py-2 text-sm" onClick={() => backend.update(`notices/${open.id}`, { pinned: !open.pinned })}><Pin size={16} /> {open.pinned ? '고정 해제' : '맨 위 고정'}</button>
              <button className="btn-ghost px-3 py-2 text-sm text-red-500" onClick={async () => { if (!ask('공지를 지울까요?')) return; await backend.remove(`notices/${open.id}`); setOpenId(null); toast('공지를 지웠어요'); }}><Trash2 size={16} /> 삭제</button>
              <button className="btn-soft px-3 py-2 text-sm" onClick={() => { setEdit(open); setOpenId(null); }}><Pencil size={16} /> 고치기</button>
            </div>
          </div>
        )}
      </Sheet>
      <NoticeEditor open={edit !== null} initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function NoticeEditor({ open, initial, onClose }: { open: boolean; initial: Notice | null; onClose: () => void }) {
  const { backend, me } = useFamily();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [emoji, setEmoji] = useState('📢');
  const [pinned, setPinned] = useState(false);
  const [important, setImportant] = useState(false);
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? '');
    setBody(initial?.body ?? '');
    setEmoji(initial?.emoji ?? '📢');
    setPinned(initial?.pinned ?? false);
    setImportant(initial?.important ?? false);
    setPicker(false);
  }, [open, initial]);

  const save = async () => {
    if (!title.trim()) return toast('제목을 적어주세요');
    const data = { title: title.trim(), body: body.trim(), emoji, pinned, important };
    if (initial) await backend.update(`notices/${initial.id}`, data);
    else await backend.add('notices', { ...data, by: me!.id, at: Date.now(), readBy: [me!.id], comments: [] });
    toast(initial ? '공지를 고쳤어요' : '공지를 올렸어요 📢');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={initial ? '공지 고치기' : '새 공지'} footer={<button className="btn-primary w-full" onClick={save}>{initial ? '저장하기' : '올리기'}</button>}>
      <div className="space-y-4">
        <div className="flex gap-2">
          <button type="button" onClick={() => setPicker(!picker)} className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-soft text-3xl">{emoji}</button>
          <input className="input text-lg font-semibold" placeholder="제목" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        {picker && <div className="rounded-3xl bg-soft p-2"><EmojiGrid onPick={(e) => { setEmoji(e); setPicker(false); }} /></div>}
        <Field label="내용"><textarea className="input min-h-[160px]" placeholder="가족에게 알릴 내용을 적어주세요" value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <div className="space-y-3 rounded-3xl bg-soft p-4">
          <Toggle on={pinned} onChange={setPinned} label="📌 맨 위에 고정" />
          <Toggle on={important} onChange={setImportant} label="🔴 중요 표시" />
        </div>
      </div>
    </Sheet>
  );
}
