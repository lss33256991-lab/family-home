import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useCollection, useFamily, toast } from '../data/store';
import type { Album } from '../data/types';
import { PageHeader, Sheet, Field, Empty, EmojiGrid } from '../components/ui';
import { relTime } from '../lib/dates';

export default function Albums() {
  const { backend, me } = useFamily();
  const nav = useNavigate();
  const { rows, loading } = useCollection<Album>('albums', { orderBy: ['at', 'desc'] });
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('📷');
  const total = rows.reduce((s, a) => s + (a.count || 0), 0);

  const create = async () => {
    if (!title.trim()) return toast('앨범 이름을 적어주세요');
    const id = await backend.add('albums', { title: title.trim(), emoji, count: 0, createdBy: me!.id, at: Date.now() });
    setOpen(false);
    setTitle('');
    nav(`/albums/${id}`);
  };

  return (
    <div className="animate-rise">
      <PageHeader sub={`앨범 ${rows.length}개 · 사진 ${total}장`} title="가족 앨범 📸" right={<button className="btn-primary px-3.5 py-2.5" onClick={() => setOpen(true)}><Plus size={18} /> 새 앨범</button>} />
      {!loading && rows.length === 0 && <div className="card"><Empty emoji="🖼️" title="첫 앨범을 만들어 보세요" desc="여행, 생일, 운동회… 추억을 모아요" action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={18} /> 앨범 만들기</button>} /></div>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((a, i) => (
          <Link key={a.id} to={`/albums/${a.id}`} className="group animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-soft shadow-card">
              {a.coverThumb ? (
                <img src={a.coverThumb} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              ) : (
                <div className="grid h-full place-items-center text-6xl">{a.emoji}</div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                <div className="text-2xl">{a.emoji}</div>
                <div className="mt-0.5 line-clamp-2 font-bold leading-snug">{a.title}</div>
                <div className="text-xs opacity-80">{a.count || 0}장 · {relTime(a.at)}</div>
              </div>
            </div>
          </Link>
        ))}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="새 앨범" footer={<button className="btn-primary w-full" onClick={create}>만들기</button>}>
        <div className="space-y-4">
          <Field label="앨범 이름"><input className="input" autoFocus placeholder="예: 2026 겨울 스키 여행" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <div>
            <span className="label">아이콘 {emoji}</span>
            <EmojiGrid onPick={setEmoji} list={'📷 🌊 🏖️ ⛷️ 🎂 🎄 🏃 🌕 🏡 🎒 🍰 🐶 ✈️ 🚗 🎡 🌸 🍂 ❄️ 🎉 💝'.split(' ')} />
          </div>
        </div>
      </Sheet>
    </div>
  );
}
