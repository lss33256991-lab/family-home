import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X, Download } from 'lucide-react';
import type { PhotoRef } from '../data/types';
import { useFamily } from '../data/store';
import { loadFull } from '../lib/photoStore';
import { cx } from './ui';

export function Lightbox<T extends PhotoRef>({ items, index, onClose, onIndex, footer }: { items: T[]; index: number; onClose: () => void; onIndex: (i: number) => void; footer?: (p: T) => ReactNode }) {
  const { backend } = useFamily();
  const p = items[index];
  const [src, setSrc] = useState<string>(p?.thumb ?? '');
  const [zoom, setZoom] = useState(false);
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const lastTap = useRef(0);

  useEffect(() => {
    if (!p) return;
    let alive = true;
    setSrc(p.thumb);
    setZoom(false);
    loadFull(backend, p).then((u) => alive && setSrc(u));
    // 다음 사진 미리 불러오기
    const n = items[index + 1];
    if (n) loadFull(backend, n).catch(() => {});
    return () => {
      alive = false;
    };
  }, [p, backend, items, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
      if (e.key === 'ArrowRight' && index < items.length - 1) onIndex(index + 1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [index, items.length, onClose, onIndex]);

  if (!p) return null;

  return createPortal(
    <div className="animate-fade fixed inset-0 z-[60] flex flex-col bg-black text-white">
      <div className="pt-safe flex items-center justify-between px-3 py-2">
        <span className="px-2 text-sm font-semibold opacity-80">{index + 1} / {items.length}</span>
        <div className="flex gap-1">
          <a href={src} download={`photo-${index + 1}.jpg`} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10" aria-label="저장"><Download size={20} /></a>
          <button onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10" aria-label="닫기"><X size={24} /></button>
        </div>
      </div>
      <div
        className={cx('relative flex-1', zoom ? 'overflow-auto' : 'overflow-hidden')}
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() })}
        onTouchEnd={(e) => {
          if (!touch.current || zoom || e.changedTouches.length !== 1) return;
          const dx = e.changedTouches[0].clientX - touch.current.x;
          const dy = e.changedTouches[0].clientY - touch.current.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0 && index < items.length - 1) onIndex(index + 1);
            if (dx > 0 && index > 0) onIndex(index - 1);
          } else if (dy > 110 && Math.abs(dy) > Math.abs(dx)) onClose();
        }}
      >
        <div className={cx('flex min-h-full items-center justify-center', zoom ? 'w-[200%]' : 'h-full w-full p-2')}>
          <img
            src={src}
            alt=""
            draggable={false}
            onClick={() => {
              const now = Date.now();
              if (now - lastTap.current < 300 || matchMedia('(pointer: fine)').matches) setZoom(!zoom);
              lastTap.current = now;
            }}
            className={cx('select-none transition-transform', zoom ? 'w-full cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in object-contain')}
          />
        </div>
        {index > 0 && <button onClick={() => onIndex(index - 1)} className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 md:grid" aria-label="이전"><ChevronLeft size={26} /></button>}
        {index < items.length - 1 && <button onClick={() => onIndex(index + 1)} className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 md:grid" aria-label="다음"><ChevronRight size={26} /></button>}
      </div>
      {footer && <div className="pb-safe px-4 py-3">{footer(p)}</div>}
    </div>,
    document.body,
  );
}
