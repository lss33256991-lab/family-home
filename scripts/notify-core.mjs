// 우리집 알림 계산 로직 (순수 함수, 테스트 가능)
// 한국 시간(KST, UTC+9) 기준으로 계산해요.

export const DEFAULT_PREFS = { timedBefore: 60, allDayEve: true, routineBefore: 30, pickup: true, morning: true, news: true, chat: true };
const KST = 9 * 3600_000;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

const pad = (n) => String(n).padStart(2, '0');
export function kstYmd(ms) {
  const d = new Date(ms + KST);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export function kstHour(ms) {
  return new Date(ms + KST).getUTCHours();
}
/** 'YYYY-MM-DD' + 'HH:mm' (한국 시간) → UTC ms */
export function kstToMs(ymd, hm = '00:00') {
  const [y, m, d] = ymd.split('-').map(Number);
  const [h, mi] = hm.split(':').map(Number);
  return Date.UTC(y, m - 1, d, h, mi) - KST;
}
export function addDaysYmd(ymd, n) {
  return kstYmd(kstToMs(ymd, '12:00') + n * 86400_000);
}
const dow = (ymd) => new Date(kstToMs(ymd, '12:00') + KST).getUTCDay();
const md = (ymd) => `${Number(ymd.slice(5, 7))}월 ${Number(ymd.slice(8, 10))}일 (${WEEK[dow(ymd)]})`;
const toMin = (t) => Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]);
const before = (min) => (min >= 60 && min % 60 === 0 ? `${min / 60}시간` : `${min}분`);

export function routinesOn(routines, date) {
  return routines
    .filter((r) => (!r.from || date >= r.from) && (!r.until || date <= r.until) && (r.days || []).includes(dow(date)))
    .map((r) => {
      const ex = r.exceptions?.[date];
      const changed = ex?.type === 'change';
      return { r, date, start: changed && ex.startTime ? ex.startTime : r.startTime, end: changed && ex.endTime ? ex.endTime : r.endTime, cancelled: ex?.type === 'cancel', ex };
    })
    .sort((a, b) => toMin(a.start) - toMin(b.start));
}

/**
 * 보낼 알림 목록 만들기
 * @param data { family, prefs: {dad,mom,son}, events, routines, notices, messages, reads: {dad: ms} }
 * @param from 지난 실행 시각(ms, 이 시각 이후 ~ now 까지의 알림만)
 * @param now 현재 시각(ms)
 * @returns [{ key, to, title, body, link, tag }]
 */
export function plan(data, from, now) {
  const { family } = data;
  if (!family?.members) return [];
  const ids = Object.keys(family.members);
  const name = (id) => family.members[id]?.name ?? id;
  const P = (id) => ({ ...DEFAULT_PREFS, ...(data.prefs?.[id] ?? {}) });
  const inWin = (t) => t > from && t <= now;
  const quiet = (t) => {
    const h = kstHour(t);
    return h >= 22 || h < 7;
  };
  const out = [];
  const push = (n) => out.push(n);
  const today = kstYmd(now);
  const days = [addDaysYmd(today, -1), today, addDaysYmd(today, 1), addDaysYmd(today, 2)];

  // 1) 일정 알림
  for (const e of data.events ?? []) {
    const who = (e.members?.length ? e.members : [e.createdBy]).filter((m) => ids.includes(m));
    const mates = (e.members ?? []).map(name).join(', ');
    const todo = (e.checklist ?? []).filter((c) => !c.done).map((c) => c.text);
    for (const m of who) {
      const p = P(m);
      const r = e.remind;
      if (r === -1) continue;
      if (e.allDay || r === 1440) {
        if (!(r === 1440 || (r == null && e.allDay && p.allDayEve))) continue;
        const t = kstToMs(addDaysYmd(e.start, -1), '20:00');
        if (!inWin(t) || now > kstToMs(e.start, '12:00')) continue;
        push({
          key: `ev:${e.id}:${e.start}:eve:${m}`,
          to: m,
          title: `📅 내일 일정: ${e.title}`,
          body: [`${md(e.start)}${e.allDay ? ' 하루 종일' : ` ${e.startTime} 시작`}`, e.place, mates && `함께: ${mates}`, todo.length && `준비물: ${todo.join(', ')}`].filter(Boolean).join(' · '),
          link: '/calendar',
          tag: `ev-${e.id}`,
        });
        continue;
      }
      if (!e.startTime) continue;
      const min = r ?? p.timedBefore;
      if (!min || min <= 0) continue;
      const start = kstToMs(e.start, e.startTime);
      const t = start - min * 60_000;
      if (!inWin(t) || now > start) continue;
      push({
        key: `ev:${e.id}:${e.start}:${e.startTime}:${min}:${m}`,
        to: m,
        title: `⏰ ${before(min)} 후: ${e.title}`,
        body: [`${e.startTime} 시작`, e.place, todo.length && `준비물: ${todo.join(', ')}`].filter(Boolean).join(' · '),
        link: '/calendar',
        tag: `ev-${e.id}`,
      });
    }
  }

  // 2) 주간 루틴 알림 + 픽업 알림
  for (const date of days) {
    for (const i of routinesOn(data.routines ?? [], date)) {
      if (i.cancelled) continue;
      const r = i.r;
      if (ids.includes(r.member)) {
        const min = P(r.member).routineBefore;
        const start = kstToMs(date, i.start);
        const t = start - min * 60_000;
        if (min > 0 && inWin(t) && now <= start) {
          push({
            key: `rt:${r.id}:${date}:${i.start}:${min}`,
            to: r.member,
            title: `${r.emoji ?? '🔁'} ${before(min)} 후 ${r.title}`,
            body: [`${i.start}~${i.end}`, i.ex?.type === 'change' && `오늘은 시간이 바뀌었어요${i.ex.note ? ` (${i.ex.note})` : ''}`, r.place, r.supplies && `준비물: ${r.supplies}`].filter(Boolean).join(' · '),
            link: '/routines',
            tag: `rt-${r.id}`,
          });
        }
      }
      if (r.pickup && ids.includes(r.pickup) && P(r.pickup).pickup) {
        const end = kstToMs(date, i.end);
        const t = end - 20 * 60_000;
        if (inWin(t) && now <= end) {
          push({
            key: `pk:${r.id}:${date}:${i.end}`,
            to: r.pickup,
            title: `🚗 픽업 시간이에요: ${name(r.member)} ${r.title}`,
            body: [`${i.end}에 끝나요`, r.place].filter(Boolean).join(' · '),
            link: '/routines',
            tag: `pk-${r.id}`,
          });
        }
      }
    }
  }

  // 3) 아침 7시 오늘 요약
  const morning = kstToMs(today, '07:00');
  if (inWin(morning) && now < kstToMs(today, '10:00')) {
    const evs = (data.events ?? []).filter((e) => e.start <= today && today <= e.end);
    const rts = routinesOn(data.routines ?? [], today).filter((i) => !i.cancelled);
    for (const m of ids) {
      if (!P(m).morning) continue;
      const lines = [];
      for (const e of evs.filter((e) => (e.members ?? []).includes(m)).sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''))) lines.push(`${e.allDay ? '종일' : e.startTime} ${e.title}`);
      for (const i of rts.filter((i) => i.r.member === m)) lines.push(`${i.start} ${i.r.emoji ?? ''}${i.r.title}`);
      for (const i of rts.filter((i) => i.r.pickup === m)) lines.push(`🚗 ${i.end} ${name(i.r.member)} ${i.r.title} 픽업`);
      const cancelled = routinesOn(data.routines ?? [], today).filter((i) => i.cancelled && (i.r.member === m || i.r.pickup === m));
      for (const i of cancelled) lines.push(`🚫 ${i.r.title} 오늘 쉬어요`);
      if (!lines.length) continue;
      push({ key: `am:${today}:${m}`, to: m, title: `☀️ ${name(m)}의 오늘 (${md(today)})`, body: lines.slice(0, 6).join('\n') + (lines.length > 6 ? `\n외 ${lines.length - 6}개` : ''), link: '/', tag: `am-${today}` });
    }
  }

  // 4) 새 일정·공지 (밤에는 조용히)
  if (!quiet(now)) {
    for (const e of data.events ?? []) {
      if (!e.createdAt || !inWin(e.createdAt)) continue;
      for (const m of ids) {
        if (m === e.createdBy || !P(m).news) continue;
        push({ key: `new-ev:${e.id}:${m}`, to: m, title: `📅 ${name(e.createdBy)}님이 새 일정을 올렸어요`, body: `${e.title} · ${md(e.start)}${e.allDay ? '' : ` ${e.startTime}`}`, link: '/calendar', tag: `new-ev-${e.id}` });
      }
    }
    for (const n of data.notices ?? []) {
      if (!inWin(n.at)) continue;
      for (const m of ids) {
        if (m === n.by || !P(m).news) continue;
        push({ key: `new-nt:${n.id}:${m}`, to: m, title: `📢 ${n.important ? '[중요] ' : ''}${name(n.by)}님의 새 공지`, body: n.title, link: '/notices', tag: `nt-${n.id}` });
      }
    }

    // 5) 새 대화
    const msgs = (data.messages ?? []).filter((x) => inWin(x.at)).sort((a, b) => a.at - b.at);
    for (const m of ids) {
      if (!P(m).chat) continue;
      const mine = msgs.filter((x) => x.by !== m && x.at > (data.reads?.[m] ?? 0));
      if (!mine.length) continue;
      const last = mine[mine.length - 1];
      const senders = [...new Set(mine.map((x) => x.by))];
      const text = (x) => x.text ?? (x.sticker ? `${x.sticker} 스티커` : '📷 사진');
      push({
        key: `chat:${m}:${last.id}`,
        to: m,
        title: senders.length === 1 ? `💬 ${name(senders[0])}` : `💬 가족 대화 ${mine.length}개`,
        body: mine.length === 1 ? text(last) : `${name(last.by)}: ${text(last)}${mine.length > 1 ? ` (외 ${mine.length - 1}개)` : ''}`,
        link: '/chat',
        tag: 'chat',
      });
    }
  }
  return out;
}
