import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { refreshPush } from '../lib/push';
import { Home, CalendarDays, Repeat, Megaphone, MessageCircle, Images, Settings } from 'lucide-react';
import { useCollection, useDoc, useFamily } from '../data/store';
import type { Message, Notice } from '../data/types';
import { Avatar, cx } from './ui';
import { isDemo } from '../lib/backend';

const NAV = [
  { to: '/', label: '홈', icon: Home, end: true },
  { to: '/calendar', label: '캘린더', icon: CalendarDays },
  { to: '/routines', label: '주간 루틴', short: '루틴', icon: Repeat },
  { to: '/notices', label: '공지', icon: Megaphone, desktopOnly: true },
  { to: '/chat', label: '대화', icon: MessageCircle },
  { to: '/albums', label: '앨범', icon: Images },
  { to: '/settings', label: '설정', icon: Settings, desktopOnly: true },
];

export function useBadges() {
  const { me } = useFamily();
  const { rows: msgs } = useCollection<Message>('messages', { orderBy: ['at', 'desc'], limit: 100 });
  const { rows: notices } = useCollection<Notice>('notices');
  const read = useDoc<{ chat: number }>(me ? `reads/${me.id}` : null);
  const chat = msgs.filter((m) => m.by !== me?.id && m.at > (read?.chat ?? 0)).length;
  const notice = notices.filter((n) => !n.readBy?.includes(me!.id)).length;
  return { chat, notice };
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="absolute -right-1.5 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white ring-2 ring-card">{n > 99 ? '99+' : n}</span>;
}

export default function Layout() {
  const { me, family, backend } = useFamily();
  const badges = useBadges();
  useEffect(() => {
    if (me) refreshPush(backend, me.id);
  }, [backend, me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const loc = useLocation();
  const isChat = loc.pathname === '/chat';
  const badgeFor = (to: string) => (to === '/chat' ? badges.chat : to === '/notices' ? badges.notice : 0);

  return (
    <div className="min-h-[100dvh] bg-bg md:flex">
      {/* PC·태블릿 사이드바 */}
      <aside className="sticky top-0 hidden h-[100dvh] w-[248px] shrink-0 flex-col border-r border-line/70 bg-card/60 px-4 py-6 backdrop-blur md:flex">
        <Link to="/" className="mb-8 flex items-center gap-2.5 px-2">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-brand text-xl shadow-[0_6px_18px_-6px_rgb(var(--brand)/0.8)]">🏡</div>
          <div>
            <div className="text-lg font-extrabold leading-tight">{family?.familyName ?? '우리집'}</div>
            <div className="text-xs text-sub">가족 공간</div>
          </div>
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => cx('flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] font-semibold transition', isActive ? 'bg-brand/10 text-brand' : 'text-sub hover:bg-soft hover:text-ink')}
            >
              <span className="relative">
                <n.icon size={20} />
                <Badge n={badgeFor(n.to)} />
              </span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        {me && (
          <Link to="/settings" className="flex items-center gap-3 rounded-2xl p-2 hover:bg-soft">
            <Avatar m={me} size={38} />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">{me.name}</div>
              <div className="truncate text-xs text-sub">{me.email}</div>
            </div>
          </Link>
        )}
      </aside>

      <div className="min-w-0 flex-1">
        {/* 모바일 상단 바 */}
        {!isChat && (
          <header className="pt-safe sticky top-0 z-30 bg-bg/85 backdrop-blur-md md:hidden">
            <div className="flex h-14 items-center justify-between px-4">
              <Link to="/" className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
                <Home size={21} strokeWidth={2.2} className="text-ink" />
                {family?.familyName ?? '우리집'}
              </Link>
              <div className="flex items-center gap-1">
                <Link to="/notices" className="icon-btn relative" aria-label="공지">
                  <Megaphone size={21} />
                  <span className="absolute right-1 top-1">
                    <Badge n={badges.notice} />
                  </span>
                </Link>
                {me && (
                  <Link to="/settings" aria-label="설정" className="ml-1">
                    <Avatar m={me} size={34} />
                  </Link>
                )}
              </div>
            </div>
          </header>
        )}

        {isDemo && !isChat && (
          <div className="mx-4 mb-1 mt-1 rounded-2xl bg-amber-100 px-4 py-2 text-center text-[13px] font-medium text-amber-900 md:mx-8 md:mt-4 dark:bg-amber-500/15 dark:text-amber-200">
            지금은 <b>데모 모드</b>예요 · 샘플 데이터로 둘러보는 중 (이 기기에만 저장돼요)
          </div>
        )}

        <main className={cx(isChat ? '' : 'mx-auto max-w-6xl px-4 pb-32 pt-3 md:px-8 md:pb-12 md:pt-6')}>
          <Outlet />
        </main>

        {/* 모바일 하단 탭 */}
        {!isChat && (
          <nav aria-label="메뉴" className="fixed inset-x-4 z-40 md:hidden" style={{ bottom: 'calc(14px + env(safe-area-inset-bottom))' }}>
            <div className="mx-auto flex h-16 max-w-md items-center justify-around rounded-full bg-card/95 px-2 shadow-[0_8px_28px_rgb(0_0_0/0.12)] ring-1 ring-line/60 backdrop-blur-lg">
              {NAV.filter((n) => !n.desktopOnly).map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} aria-label={n.label} className="grid h-12 w-14 place-items-center">
                  {({ isActive }) => (
                    <span className={cx('relative flex h-11 w-[52px] flex-col items-center justify-center gap-px rounded-full transition', isActive ? 'bg-ink text-bg' : 'text-sub')}>
                      <n.icon size={21} strokeWidth={isActive ? 2.3 : 1.9} />
                      <span className={cx('text-[10px] font-semibold leading-none', isActive && 'sr-only')}>{n.short ?? n.label}</span>
                      <Badge n={badgeFor(n.to)} />
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
