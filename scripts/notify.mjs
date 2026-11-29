// 우리집 알림 보내기: GitHub Actions가 약 10분마다 실행해요.
// 필요한 환경변수: FIREBASE_SERVICE_ACCOUNT (서비스 계정 JSON 전체)
// 시험 실행: DRY_RUN=1 이면 보내지 않고 목록만 출력
import { createHash } from 'node:crypto';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { plan, kstYmd, addDaysYmd } from './notify-core.mjs';

const DRY = !!process.env.DRY_RUN;
const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
initializeApp({ credential: raw ? cert(JSON.parse(raw)) : applicationDefault() });
const db = getFirestore();

const now = Date.now();
const stateRef = db.doc('system/notifier');
const state = (await stateRef.get()).data() ?? {};
// 지난 실행 이후 ~ 지금. 너무 오래 멈춰 있었다면 최근 2시간만.
const from = Math.max(state.lastRun ?? now - 15 * 60_000, now - 2 * 3600_000);

const all = async (q) => (await q.get()).docs.map((d) => ({ ...d.data(), id: d.id }));
const family = (await db.doc('config/family').get()).data();
if (!family) {
  console.log('아직 가족 공간이 없어요. 건너뜀.');
  process.exit(0);
}
const byId = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));
const [prefs, events, routines, notices, messages, readsRows, tokens] = await Promise.all([
  all(db.collection('notifyPrefs')).then(byId),
  all(db.collection('events').where('end', '>=', addDaysYmd(kstYmd(now), -1))),
  all(db.collection('routines')),
  all(db.collection('notices').where('at', '>', from)),
  all(db.collection('messages').where('at', '>', from)),
  all(db.collection('reads')),
  all(db.collection('pushTokens')),
]);
const reads = Object.fromEntries(readsRows.map((r) => [r.id, r.chat ?? 0]));

const list = plan({ family, prefs, events, routines, notices, messages, reads }, from, now);
console.log(`[${new Date(now).toISOString()}] 확인 구간 ${new Date(from).toISOString()} ~ / 알림 후보 ${list.length}개, 기기 ${tokens.length}대`);

let sent = 0;
let anyRetry = false;
const dead = new Set();
for (const n of list) {
  const devs = tokens.filter((t) => t.member === n.to).map((t) => t.id);
  if (DRY) {
    console.log(`  → ${n.to} (${devs.length}대): ${n.title} | ${n.body}`);
    continue;
  }
  // 같은 알림을 두 번 보내지 않도록 기록 (이미 있으면 건너뜀)
  const logId = createHash('sha1').update(n.key).digest('hex');
  try {
    await db.doc(`notifLog/${logId}`).create({ key: n.key, to: n.to, at: now });
  } catch {
    continue;
  }
  if (!devs.length) continue;
  const res = await getMessaging().sendEachForMulticast({
    tokens: devs,
    data: { title: n.title, body: n.body, link: n.link ?? '/', tag: n.tag ?? '' },
    webpush: { headers: { Urgency: 'high', TTL: String(6 * 3600) } },
  });
  let retry = false;
  res.responses.forEach((r, i) => {
    if (r.success) sent++;
    else if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'].includes(r.error?.code)) dead.add(devs[i]);
    else {
      retry = true;
      console.warn('  보내기 실패', r.error?.code, r.error?.message);
    }
  });
  // 일시적인 오류로 아무 기기에도 못 보냈으면 기록을 지워 다음 실행 때 다시 시도
  if (retry && res.successCount === 0) {
    await db.doc(`notifLog/${logId}`).delete();
    anyRetry = true;
  }
}

for (const t of dead) await db.doc(`pushTokens/${t}`).delete();
if (!DRY) {
  // 다시 보낼 알림이 있으면 구간을 넘기지 않음 (보낸 알림은 기록 덕분에 중복되지 않아요)
  if (!anyRetry) await stateRef.set({ lastRun: now }, { merge: true });
  // 2주 지난 기록 정리
  const old = await db.collection('notifLog').where('at', '<', now - 14 * 86400_000).limit(300).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
}
console.log(`보낸 알림 ${sent}건, 정리한 기기 ${dead.size}대`);
process.exit(0);
