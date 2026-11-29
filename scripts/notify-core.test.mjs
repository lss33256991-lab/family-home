import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan, kstToMs } from './notify-core.mjs';

const family = { members: { dad: { name: '아빠' }, mom: { name: '엄마' }, son: { name: '아들' } } };
// 2026-12-01(화)
const at = (hm, ymd = '2026-12-01') => kstToMs(ymd, hm);
const run = (data, fromHm, nowHm, ymd) => plan({ family, ...data }, at(fromHm, ymd), at(nowHm, ymd));

test('시간 일정: 1시간 전 알림 (기본)', () => {
  const events = [{ id: 'e1', title: '학부모 상담', start: '2026-12-01', end: '2026-12-01', allDay: false, startTime: '15:00', members: ['mom', 'son'], createdBy: 'mom', createdAt: 0 }];
  const out = run({ events }, '13:55', '14:05');
  assert.deepEqual(out.map((n) => n.to).sort(), ['mom', 'son']);
  assert.match(out[0].title, /1시간 후: 학부모 상담/);
  assert.equal(run({ events }, '14:05', '14:15').length, 0, '구간 밖이면 안 보냄');
});

test('일정별 알림 끔(-1)과 10분 전', () => {
  const base = { id: 'e2', title: '회식', start: '2026-12-01', end: '2026-12-01', allDay: false, startTime: '19:00', members: ['dad'], createdBy: 'dad', createdAt: 0 };
  assert.equal(run({ events: [{ ...base, remind: -1 }] }, '17:55', '18:05').length, 0);
  const o = run({ events: [{ ...base, remind: 10 }] }, '18:45', '18:55');
  assert.equal(o.length, 1);
  assert.match(o[0].title, /10분 후/);
});

test('사람별 설정: 시간 일정 알림 끔', () => {
  const events = [{ id: 'e3', title: 'x', start: '2026-12-01', end: '2026-12-01', allDay: false, startTime: '15:00', members: ['dad', 'mom'], createdBy: 'dad', createdAt: 0 }];
  const out = run({ events, prefs: { dad: { timedBefore: 0 } } }, '13:55', '14:05');
  assert.deepEqual(out.map((n) => n.to), ['mom']);
});

test('하루 종일 일정: 전날 저녁 8시 + 준비물', () => {
  const events = [{ id: 'e4', title: '현장체험학습', start: '2026-12-02', end: '2026-12-02', allDay: true, members: ['son'], createdBy: 'mom', createdAt: 0, checklist: [{ text: '도시락', done: false }, { text: '물', done: true }] }];
  const out = run({ events }, '19:55', '20:05');
  assert.equal(out.length, 1);
  assert.match(out[0].title, /내일 일정/);
  assert.match(out[0].body, /준비물: 도시락$/);
});

test('주간 루틴: 30분 전 + 픽업 20분 전, 휴강이면 안 보냄', () => {
  const routines = [{ id: 'r1', title: '수학학원', emoji: '➗', member: 'son', days: [2], startTime: '17:40', endTime: '19:10', pickup: 'mom', exceptions: {} }];
  const a = run({ routines }, '17:05', '17:15');
  assert.equal(a.length, 1);
  assert.equal(a[0].to, 'son');
  const b = run({ routines }, '18:45', '18:55');
  assert.equal(b.length, 1);
  assert.equal(b[0].to, 'mom');
  assert.match(b[0].title, /픽업/);
  const cancelled = [{ ...routines[0], exceptions: { '2026-12-01': { type: 'cancel' } } }];
  assert.equal(run({ routines: cancelled }, '17:05', '17:15').length, 0);
});

test('루틴 시간 변경 반영', () => {
  const routines = [{ id: 'r2', title: '영어', member: 'son', days: [2], startTime: '15:00', endTime: '17:00', exceptions: { '2026-12-01': { type: 'change', startTime: '16:00', endTime: '18:00', note: '보강' } } }];
  assert.equal(run({ routines }, '14:25', '14:35').length, 0);
  const o = run({ routines }, '15:25', '15:35');
  assert.equal(o.length, 1);
  assert.match(o[0].body, /16:00~18:00 · 오늘은 시간이 바뀌었어요 \(보강\)/);
});

test('아침 7시 요약', () => {
  const routines = [{ id: 'r1', title: '수학학원', emoji: '➗', member: 'son', days: [2], startTime: '17:40', endTime: '19:10', pickup: 'mom', exceptions: {} }];
  const events = [{ id: 'e5', title: '팀 회식', start: '2026-12-01', end: '2026-12-01', allDay: false, startTime: '19:00', members: ['dad'], createdBy: 'dad', createdAt: 0 }];
  const out = run({ routines, events }, '06:55', '07:05');
  const by = Object.fromEntries(out.map((n) => [n.to, n]));
  assert.match(by.son.body, /17:40 ➗수학학원/);
  assert.match(by.mom.body, /픽업/);
  assert.match(by.dad.body, /19:00 팀 회식/);
});

test('새 일정·공지: 올린 사람 빼고, 밤에는 조용히', () => {
  const events = [{ id: 'e6', title: '캠핑', start: '2026-12-05', end: '2026-12-06', allDay: true, members: ['dad'], createdBy: 'dad', createdAt: at('12:00') }];
  const notices = [{ id: 'n1', title: '용돈 규칙', by: 'mom', at: at('12:01') }];
  const out = run({ events, notices }, '11:55', '12:05');
  assert.deepEqual(out.filter((n) => n.key.startsWith('new-ev')).map((n) => n.to).sort(), ['mom', 'son']);
  assert.deepEqual(out.filter((n) => n.key.startsWith('new-nt')).map((n) => n.to).sort(), ['dad', 'son']);
  const night = [{ ...events[0], createdAt: at('23:00') }];
  assert.equal(run({ events: night }, '22:55', '23:05').length, 0);
});

test('대화: 안 읽은 사람에게 한 번에 묶어서', () => {
  const messages = [
    { id: 'm1', by: 'son', text: '배고파요', at: at('12:01') },
    { id: 'm2', by: 'son', sticker: '🥳', at: at('12:02') },
  ];
  const out = run({ messages, reads: { mom: at('12:03') } }, '11:55', '12:05');
  assert.deepEqual(out.map((n) => n.to), ['dad']);
  assert.equal(out[0].title, '💬 아들');
  assert.match(out[0].body, /외 1개/);
});
