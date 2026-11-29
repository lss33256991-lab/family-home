import type { Backend } from '../data/backend';
import type { MemberId } from '../data/types';

const TOKEN_KEY = 'family-push-token';
const VAPID = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;

export type PushState = 'on' | 'off' | 'denied' | 'unsupported' | 'ios-install' | 'demo' | 'no-key';

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

function savedToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function pushState(backend: Backend): PushState {
  if (backend.mode === 'demo') return 'demo';
  if (!VAPID) return 'no-key';
  if (!('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window)) return isIOS() && !isStandalone() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && savedToken() ? 'on' : 'off';
}

async function getMessagingToken(): Promise<string> {
  const [{ getApp }, { getMessaging, getToken, isSupported }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  if (!(await isSupported())) throw new Error('unsupported');
  const reg = await navigator.serviceWorker.ready;
  return getToken(getMessaging(getApp()), { vapidKey: VAPID, serviceWorkerRegistration: reg });
}

/** 이 기기에서 알림 켜기 */
export async function enablePush(backend: Backend, member: MemberId): Promise<PushState> {
  const st = pushState(backend);
  if (st === 'demo' || st === 'no-key' || st === 'unsupported' || st === 'ios-install' || st === 'denied') return st;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const token = await getMessagingToken();
  await backend.set(`pushTokens/${token}`, { member, ua: navigator.userAgent.slice(0, 160), at: Date.now() });
  try { localStorage.setItem(TOKEN_KEY, token); } catch { /* noop */ }
  return 'on';
}

export async function disablePush(backend: Backend) {
  const token = savedToken();
  if (token) {
    await backend.remove(`pushTokens/${token}`).catch(() => {});
    try {
      const [{ getApp }, { getMessaging, deleteToken }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
      await deleteToken(getMessaging(getApp()));
    } catch { /* noop */ }
  }
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* noop */ }
}

/** 앱을 열 때마다 토큰을 새로 저장 (토큰이 바뀌는 경우 대비) */
export async function refreshPush(backend: Backend, member: MemberId) {
  if (pushState(backend) !== 'on') return;
  try {
    const token = await getMessagingToken();
    const old = savedToken();
    if (old && old !== token) await backend.remove(`pushTokens/${old}`).catch(() => {});
    await backend.set(`pushTokens/${token}`, { member, ua: navigator.userAgent.slice(0, 160), at: Date.now() });
    localStorage.setItem(TOKEN_KEY, token);
  } catch { /* noop */ }
}

export interface NotifyPrefs {
  timedBefore: number; // 시간 있는 일정: 몇 분 전 (0 = 끔)
  allDayEve: boolean; // 하루 종일 일정: 전날 저녁 8시
  routineBefore: number; // 주간 루틴: 몇 분 전 (0 = 끔)
  pickup: boolean; // 픽업 담당일 때 끝나기 20분 전
  morning: boolean; // 아침 7시 오늘 요약
  news: boolean; // 다른 가족이 새 일정·공지를 올리면
  chat: boolean; // 새 대화
}

export const DEFAULT_PREFS: NotifyPrefs = { timedBefore: 60, allDayEve: true, routineBefore: 30, pickup: true, morning: true, news: true, chat: true };
