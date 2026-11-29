import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Heart, ImagePlus, MoreHorizontal, Trash2, Pencil, Image as ImageIcon } from 'lucide-react';
import { useCollection, useDoc, useFamily, toast } from '../data/store';
import type { Album, Photo } from '../data/types';
import { ops } from '../data/backend';
import { Empty, Avatar, Sheet, Field, cx, Segmented, ask } from '../components/ui';
import { Lightbox } from '../components/Lightbox';
import { savePhoto, deletePhotoData } from '../lib/photoStore';
import { fmtMD, ymd } from '../lib/dates';

export default function AlbumDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { backend, me, member } = useFamily();
  const album = useDoc<Album>(`albums/${id}`);
  const { rows, loading } = useCollection<Photo>('photos', { where: ['albumId', '==', id] });
  const [sort, setSort] = useState<'new' | 'old'>('new');
  const [view, setView] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [menu, setMenu] = useState(false);
  const [rename, setRename] = useState('');
  const [captionEdit, setCaptionEdit] = useState<Photo | null>(null);
  const [caption, setCaption] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const photos = useMemo(() => [...rows].sort((a, b) => ((b.takenAt ?? b.at) - (a.takenAt ?? a.at)) * (sort === 'new' ? 1 : -1)), [rows, sort]);

  // 날짜별 묶기
  const groups = useMemo(() => {
    const g: { key: string; items: { p: Photo; idx: number }[] }[] = [];
    photos.forEach((p, idx) => {
      const k = ymd(new Date(p.takenAt ?? p.at)).slice(0, 7);
      const last = g[g.length - 1];
      if (last?.key === k) last.items.push({ p, idx });
      else g.push({ key: k, items: [{ p, idx }] });
    });
    return g;
  }, [photos]);

  const upload = async (files: FileList | null) => {
    if (!files?.length || !id) return;
    const list = Array.from(files);
    setProgress({ done: 0, total: list.length });
    let ok = 0;
    for (const f of list) {
      try {
        const ref = await savePhoto(backend, f);
        await backend.add('photos', { ...ref, albumId: id, by: me!.id, at: Date.now(), hearts: [], caption: '' });
        if (ok === 0) await backend.update(`albums/${id}`, { coverThumb: ref.thumb });
        ok++;
        await backend.update(`albums/${id}`, { count: ops.inc(1) });
      } catch (e) {
        toast(`${f.name}: ${(e as Error).message}`);
      }
      setProgress((p) => p && { ...p, done: p.done + 1 });
    }
    setProgress(null);
    if (fileRef.current) fileRef.current.value = '';
    if (ok) toast(`사진 ${ok}장을 올렸어요 📸`);
  };

  const removePhoto = async (p: Photo) => {
    if (!ask('이 사진을 지울까요?')) return;
    await deletePhotoData(backend, p);
    await backend.remove(`photos/${p.id}`);
    await backend.update(`albums/${id}`, { count: ops.inc(-1) });
    const rest = photos.filter((x) => x.id !== p.id);
    if (album?.coverThumb === p.thumb) await backend.update(`albums/${id}`, { coverThumb: rest[0]?.thumb ?? '' });
    setView(rest.length ? Math.min(view ?? 0, rest.length - 1) : null);
  };

  const heart = (p: Photo) => backend.update(`photos/${p.id}`, { hearts: p.hearts?.includes(me!.id) ? ops.remove(me!.id) : ops.union(me!.id) });

  if (!album && !loading) {
    return <Empty emoji="🔍" title="앨범을 찾을 수 없어요" action={<Link to="/albums" className="btn-soft">앨범 목록으로</Link>} />;
  }

  return (
    <div className="animate-rise">
      <div className="mb-4 flex items-center gap-2">
        <Link to="/albums" className="icon-btn -ml-2" aria-label="뒤로"><ChevronLeft size={24} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-extrabold">{album?.emoji} {album?.title}</h1>
          <div className="text-sm text-sub">사진 {photos.length}장</div>
        </div>
        <button className="icon-btn" onClick={() => { setRename(album?.title ?? ''); setMenu(true); }} aria-label="앨범 설정"><MoreHorizontal size={22} /></button>
        <button className="btn-primary px-3.5 py-2.5" onClick={() => fileRef.current?.click()} disabled={!!progress}><ImagePlus size={18} /> <span className="hidden sm:inline">사진 올리기</span></button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
      </div>

      {progress && (
        <div className="card mb-4 p-4">
          <div className="mb-2 text-sm font-semibold">사진 올리는 중… {progress.done}/{progress.total}</div>
          <div className="h-2 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} /></div>
        </div>
      )}

      {photos.length > 1 && <div className="mb-3 flex justify-end"><Segmented value={sort} onChange={setSort} options={[{ value: 'new', label: '최신순' }, { value: 'old', label: '오래된순' }]} /></div>}

      {!loading && photos.length === 0 ? (
        <button onClick={() => fileRef.current?.click()} className="card flex w-full flex-col items-center border-2 border-dashed border-line py-16 text-sub transition hover:border-brand">
          <ImageIcon size={40} />
          <div className="mt-3 font-bold text-ink">사진을 올려주세요</div>
          <div className="text-sm">여러 장을 한 번에 고를 수 있어요</div>
        </button>
      ) : (
        groups.map((g) => (
          <div key={g.key} className="mb-5">
            <div className="mb-2 px-1 text-sm font-bold text-sub">{g.key.slice(0, 4)}년 {Number(g.key.slice(5, 7))}월</div>
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 md:gap-1.5 lg:grid-cols-5">
              {g.items.map(({ p, idx }) => (
                <button key={p.id} onClick={() => setView(idx)} className="group relative aspect-square overflow-hidden rounded-xl bg-soft md:rounded-2xl">
                  <img src={p.thumb} alt={p.caption ?? ''} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  {p.hearts?.length > 0 && <span className="absolute bottom-1 right-1 flex items-center gap-0.5 rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur"><Heart size={10} fill="currentColor" />{p.hearts.length}</span>}
                </button>
              ))}
            </div>
          </div>
        ))
      )}

      {view !== null && photos[view] && (
        <Lightbox
          items={photos}
          index={view}
          onIndex={setView}
          onClose={() => setView(null)}
          footer={(p) => (
            <div className="mx-auto flex max-w-2xl items-center gap-3">
              <Avatar m={member(p.by)} size={34} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold">{p.caption || <span className="opacity-50">설명 없음</span>}</div>
                <div className="text-xs opacity-60">{member(p.by).name} · {fmtMD(ymd(new Date(p.takenAt ?? p.at)))}</div>
              </div>
              <button onClick={() => heart(p)} className={cx('flex items-center gap-1 rounded-full px-3 py-2 text-sm font-bold', p.hearts?.includes(me!.id) ? 'bg-rose-500 text-white' : 'bg-white/10')}>
                <Heart size={16} fill={p.hearts?.includes(me!.id) ? 'currentColor' : 'none'} /> {p.hearts?.length || ''}
                <span className="text-xs">{p.hearts?.map((h) => member(h).emoji).join('')}</span>
              </button>
              <button onClick={() => { setCaption(p.caption ?? ''); setCaptionEdit(p); }} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="설명 쓰기"><Pencil size={16} /></button>
              <button onClick={() => backend.update(`albums/${id}`, { coverThumb: p.thumb }).then(() => toast('앨범 표지로 정했어요'))} className="hidden rounded-full bg-white/10 px-3 py-2 text-xs font-semibold sm:block">표지로</button>
              <button onClick={() => removePhoto(p)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-red-300" aria-label="삭제"><Trash2 size={16} /></button>
            </div>
          )}
        />
      )}

      <Sheet open={!!captionEdit} onClose={() => setCaptionEdit(null)} title="사진 설명" footer={<button className="btn-primary w-full" onClick={async () => { await backend.update(`photos/${captionEdit!.id}`, { caption }); setCaptionEdit(null); }}>저장</button>}>
        <input className="input" autoFocus value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="예: 처음으로 스키 탄 날!" />
      </Sheet>

      <Sheet open={menu} onClose={() => setMenu(false)} title="앨범 설정">
        <div className="space-y-4">
          <Field label="앨범 이름"><input className="input" value={rename} onChange={(e) => setRename(e.target.value)} /></Field>
          <button className="btn-primary w-full" onClick={async () => { await backend.update(`albums/${id}`, { title: rename.trim() || album!.title }); setMenu(false); toast('이름을 바꿨어요'); }}>이름 저장</button>
          <button
            className="btn-ghost w-full text-red-500"
            onClick={async () => {
              if (!ask(`'${album?.title}' 앨범과 사진 ${photos.length}장을 모두 지울까요?`)) return;
              for (const p of photos) { await deletePhotoData(backend, p); await backend.remove(`photos/${p.id}`); }
              await backend.remove(`albums/${id}`);
              toast('앨범을 지웠어요');
              nav('/albums');
            }}
          >
            <Trash2 size={16} /> 앨범 삭제
          </button>
        </div>
      </Sheet>
    </div>
  );
}
