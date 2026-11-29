import type { MemberId } from './types';
import { addDays, ymd } from '../lib/dates';

export const DEMO_EMAILS: Record<MemberId, string> = {
  dad: 'dad@demo.family',
  mom: 'mom@demo.family',
  son: 'son@demo.family',
};

export const DEFAULT_MEMBERS = {
  dad: { id: 'dad', name: '아빠', emoji: '🐻', color: '#4C7DFF' },
  mom: { id: 'mom', name: '엄마', emoji: '🐰', color: '#FF6F7D' },
  son: { id: 'son', name: '아들', emoji: '🦖', color: '#22B573' },
} as const;

/** 샘플 사진: 외부 이미지 없이 그린 일러스트 */
function scene(c1: string, c2: string, emoji: string, extra = '', w = 1200, h = 900): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
<radialGradient id="s" cx="0.8" cy="0.2" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#s)"/>
<ellipse cx="${w * 0.5}" cy="${h * 1.05}" rx="${w * 0.8}" ry="${h * 0.32}" fill="#fff" fill-opacity="0.18"/>
${extra}
<text x="50%" y="56%" font-size="${Math.round(h * 0.34)}" text-anchor="middle" dominant-baseline="middle">${emoji}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const dots = (n: number, color: string) =>
  Array.from({ length: n }, (_, i) => `<circle cx="${(i * 197) % 1200}" cy="${(i * 113) % 500}" r="${6 + (i % 4) * 4}" fill="${color}" fill-opacity="0.35"/>`).join('');

export function buildSeed() {
  const now = Date.now();
  const t = new Date();
  const d = (n: number) => ymd(addDays(t, n));
  const H = 3600_000;
  const db: Record<string, Record<string, Record<string, unknown> & { id: string }>> = {};
  const put = (col: string, id: string, data: Record<string, unknown>) => {
    db[col] = db[col] ?? {};
    db[col][id] = { ...data, id };
  };

  put('config', 'family', {
    familyName: '우리집',
    emails: Object.values(DEMO_EMAILS),
    members: {
      dad: { ...DEFAULT_MEMBERS.dad, email: DEMO_EMAILS.dad },
      mom: { ...DEFAULT_MEMBERS.mom, email: DEMO_EMAILS.mom },
      son: { ...DEFAULT_MEMBERS.son, email: DEMO_EMAILS.son },
    },
    createdAt: now - 90 * 24 * H,
  });

  // ---------- 일정 ----------
  const ev = (id: string, e: Record<string, unknown>) =>
    put('events', id, { allDay: true, checklist: [], comments: [], reactions: {}, createdAt: now - 5 * 24 * H, category: 'family', ...e });
  ev('e1', { title: '가족 영화의 밤 🍿', start: d(0), end: d(0), allDay: false, startTime: '19:30', endTime: '21:30', members: ['dad', 'mom', 'son'], category: 'family', place: '거실', memo: '아들이 영화 고르는 날! 팝콘은 아빠 담당', createdBy: 'son', reactions: { '🎉': ['dad', 'mom'] } });
  ev('e2', { title: '치과 정기검진', start: d(-2), end: d(-2), allDay: false, startTime: '10:00', endTime: '10:40', members: ['son', 'mom'], category: 'hospital', place: '튼튼어린이치과', createdBy: 'mom' });
  ev('e3', { title: '체육복 입고 등교', start: d(1), end: d(1), members: ['son'], category: 'school', createdBy: 'mom', checklist: [{ id: 'c1', text: '체육복', done: false }, { id: 'c2', text: '물통', done: false }] });
  ev('e4', { title: '학부모 상담', start: d(3), end: d(3), allDay: false, startTime: '15:00', endTime: '15:30', members: ['mom', 'son'], category: 'school', place: '4학년 2반 교실', memo: '담임 선생님과 2학기 생활 상담', createdBy: 'mom', comments: [{ id: 'k1', by: 'dad', text: '반차 쓰고 같이 갈게요!', at: now - 20 * H }] });
  ev('e5', { title: '엄마 야근', start: d(4), end: d(4), allDay: false, startTime: '18:00', endTime: '21:00', members: ['mom'], category: 'work', memo: '저녁은 아빠랑 아들 둘이서 🍜', createdBy: 'mom' });
  ev('e6', { title: '팀 회식', start: d(5), end: d(5), allDay: false, startTime: '19:00', endTime: '22:00', members: ['dad'], category: 'work', place: '강남역', createdBy: 'dad' });
  ev('e7', { title: '부산 출장', start: d(7), end: d(8), members: ['dad'], category: 'work', memo: 'KTX 07:30 출발', createdBy: 'dad', reactions: { '🥲': ['son'] } });
  ev('e8', { title: '수학 단원평가 ✏️', start: d(10), end: d(10), members: ['son'], category: 'school', dday: true, memo: '분수의 덧셈과 뺄셈', createdBy: 'son', reactions: { '💪': ['dad', 'mom'] } });
  ev('e9', { title: '엄마 생일 🎂', start: d(12), end: d(12), members: ['dad', 'mom', 'son'], category: 'anniv', dday: true, memo: '쉿! 깜짝 파티 준비 중 (엄마는 못 본 척 해주세요)', createdBy: 'dad', comments: [{ id: 'k2', by: 'son', text: '편지 쓰고 있어요!', at: now - 30 * H }] });
  ev('e10', { title: '영어학원 레벨테스트', start: d(18), end: d(18), allDay: false, startTime: '15:00', endTime: '16:00', members: ['son'], category: 'academy', createdBy: 'mom' });
  ev('e11', { title: '강원도 가족 스키 여행 ⛷️', start: d(31), end: d(33), members: ['dad', 'mom', 'son'], category: 'family', dday: true, place: '평창', createdBy: 'dad', checklist: [{ id: 's1', text: '스키복·장갑', done: true }, { id: 's2', text: '고글', done: false }, { id: 's3', text: '숙소 예약 확인', done: true }, { id: 's4', text: '아들 핫팩', done: false }] });
  ev('e12', { title: '아빠 건강검진', start: d(15), end: d(15), allDay: false, startTime: '08:00', endTime: '11:00', members: ['dad'], category: 'hospital', memo: '전날 저녁 9시 이후 금식', createdBy: 'mom' });
  ev('e13', { title: '친구 생일파티 (민준)', start: d(6), end: d(6), allDay: false, startTime: '13:00', endTime: '15:00', members: ['son'], category: 'etc', place: '키즈카페', memo: '선물: 레고 미니피규어', createdBy: 'son' });

  // ---------- 주간 루틴 ----------
  const rt = (id: string, r: Record<string, unknown>) => put('routines', id, { exceptions: {}, createdBy: 'mom', createdAt: now - 60 * 24 * H, pickup: '', ...r });
  rt('r1', { title: '학교', emoji: '🏫', color: '#F5A524', member: 'son', days: [1, 3, 5], startTime: '08:40', endTime: '13:40', place: '햇살초등학교 4학년 2반', supplies: '알림장, 필통' });
  rt('r2', { title: '학교 (6교시)', emoji: '🏫', color: '#F5A524', member: 'son', days: [2, 4], startTime: '08:40', endTime: '14:30', place: '햇살초등학교 4학년 2반' });
  rt('r3', { title: '영어학원', emoji: '📘', color: '#4C7DFF', member: 'son', days: [1, 3, 5], startTime: '15:00', endTime: '17:00', place: '튼튼영어 (학교 앞 셔틀)', teacher: 'Emma 선생님', phone: '02-123-4567', supplies: '단어장, 숙제' });
  rt('r4', { title: '방과후 로봇코딩', emoji: '🤖', color: '#8B5CF6', member: 'son', days: [2], startTime: '14:40', endTime: '16:00', place: '학교 과학실', from: d(-80), until: d(20) });
  rt('r5', { title: '피아노', emoji: '🎹', color: '#EC4899', member: 'son', days: [2, 4], startTime: '16:30', endTime: '17:20', place: '도레미 피아노', teacher: '김선생님', phone: '010-1234-5678' });
  rt('r6', { title: '수학학원', emoji: '➗', color: '#14B8A6', member: 'son', days: [2, 4], startTime: '17:40', endTime: '19:10', place: '생각수학', pickup: 'mom', supplies: '교재, 오답노트' });
  rt('r7', { title: '수영', emoji: '🏊', color: '#06B6D4', member: 'son', days: [6], startTime: '10:00', endTime: '11:00', place: '구민체육센터', pickup: 'dad', supplies: '수영복, 수경, 수모, 수건' });
  rt('r8', { title: '아침 운동', emoji: '🏋️', color: '#4C7DFF', member: 'dad', days: [1, 3], startTime: '06:30', endTime: '07:30', place: '회사 앞 헬스장', createdBy: 'dad' });
  rt('r9', { title: '요가', emoji: '🧘', color: '#FF6F7D', member: 'mom', days: [4], startTime: '20:00', endTime: '21:00', place: '동네 요가원', createdBy: 'mom' });
  rt('r10', { title: '태권도', emoji: '🥋', color: '#EF4444', member: 'son', days: [1, 3, 5], startTime: '17:20', endTime: '18:20', place: '용인태권도', pickup: 'dad' });

  // 이번 주 예외: 다음 목요일 피아노 휴강, 다음 금요일 영어 시간 변경
  const nextDow = (dow: number) => {
    const n = (dow - t.getDay() + 7) % 7 || 7;
    return d(n);
  };
  (db.routines.r5.exceptions as Record<string, unknown>)[nextDow(4)] = { type: 'cancel', note: '선생님 사정으로 휴강' };
  (db.routines.r3.exceptions as Record<string, unknown>)[nextDow(5)] = { type: 'change', startTime: '16:00', endTime: '18:00', note: '보강 수업으로 1시간 늦게 시작' };

  // ---------- 공지 ----------
  put('notices', 'n1', { title: '이번 주 학원 변경사항', emoji: '📢', body: '• 목요일 피아노는 선생님 사정으로 휴강이에요.\n• 금요일 영어학원은 보강 때문에 4시에 시작해요.\n\n주간 루틴에 이미 반영해 두었어요!', pinned: true, important: true, by: 'mom', at: now - 3 * H, readBy: ['mom', 'dad'], comments: [{ id: 'q1', by: 'son', text: '목요일에 친구랑 놀아도 돼요? 🙏', at: now - 2 * H }] });
  put('notices', 'n2', { title: '우리집 용돈 규칙', emoji: '💰', body: '1. 용돈은 매주 일요일 저녁에 받아요 (5,000원)\n2. 방 정리 + 숙제 다 하면 보너스 1,000원\n3. 사고 싶은 게 있으면 용돈 기입장에 먼저 적기!', pinned: true, important: false, by: 'dad', at: now - 14 * 24 * H, readBy: ['dad', 'mom', 'son'], comments: [] });
  put('notices', 'n3', { title: '주말 대청소 역할 분담', emoji: '🧹', body: '아빠: 화장실, 베란다\n엄마: 주방, 냉장고 정리\n아들: 내 방, 신발장 정리\n\n끝나면 다 같이 치킨 먹어요 🍗', pinned: false, important: false, by: 'dad', at: now - 26 * H, readBy: ['dad', 'son'], comments: [{ id: 'q2', by: 'son', text: '치킨 좋아요!!', at: now - 25 * H }] });
  put('notices', 'n4', { title: '크리스마스 선물 위시리스트 받아요', emoji: '🎄', body: '각자 받고 싶은 선물을 댓글로 남겨주세요. 산타 할아버지께 잘 전달할게요 😉', pinned: false, important: false, by: 'mom', at: now - 3 * 24 * H, readBy: ['mom', 'dad', 'son'], comments: [{ id: 'q3', by: 'son', text: '레고 테크닉 포르쉐요!!!', at: now - 70 * H }, { id: 'q4', by: 'dad', text: '저는 푹 자는 주말이요 😴', at: now - 60 * H }] });

  // ---------- 대화 ----------
  const msgs: [MemberId, string | null, string | null, number][] = [
    ['mom', '오늘 저녁 뭐 먹을까? 🍽️', null, 26],
    ['son', '떡볶이요!!', null, 25.9],
    ['dad', '찬성 👍 퇴근길에 사갈게', null, 25.8],
    ['son', null, '🥳', 25.7],
    ['mom', '아들 오늘 영어 숙제 했어?', null, 5],
    ['son', '네 다 했어요! 단어 시험 100점 맞았어요 😎', null, 4.8],
    ['dad', '오 대단한데? 주말에 아이스크림 쏜다 🍦', null, 4.6],
    ['son', null, '😍', 4.5],
    ['mom', '오늘 영화의 밤 7시 반이에요. 아들이 영화 골라두기!', null, 1.2],
    ['son', '인사이드 아웃 2 볼래요', null, 0.6],
  ];
  msgs.forEach(([by, text, sticker, ago], i) => put('messages', 'm' + i, { by, ...(text ? { text } : {}), ...(sticker ? { sticker } : {}), at: now - ago * H }));
  put('reads', 'dad', { chat: now - 4.6 * H });
  put('reads', 'mom', { chat: now - 1.2 * H });
  put('reads', 'son', { chat: now });

  // ---------- 앨범 ----------
  const albums: [string, string, string, [string, string, string, string, string?][]][] = [
    ['a1', '제주도 여름 여행', '🌊', [
      ['#7DD3FC', '#2563EB', '🌊', '협재 해변에서 첫 물놀이', 'dad'], ['#FDE68A', '#F97316', '🌅', '성산일출봉 일출', 'mom'],
      ['#BBF7D0', '#16A34A', '🍊', '감귤 따기 체험!', 'son'], ['#A5F3FC', '#0891B2', '🐬', '돌고래 봤어요', 'son'],
      ['#FBCFE8', '#DB2777', '🍦', '한라봉 아이스크림', 'mom'], ['#C7D2FE', '#4F46E5', '✈️', '집으로 가는 비행기', 'dad'],
    ]],
    ['a2', '아들 가을 운동회', '🏃', [
      ['#FEF08A', '#EAB308', '🏃', '계주 1등!', 'mom'], ['#FECACA', '#DC2626', '🏅', '메달 받았어요', 'son'],
      ['#BFDBFE', '#3B82F6', '🎽', '청팀 화이팅', 'dad'], ['#DDD6FE', '#7C3AED', '🍱', '엄마표 도시락', 'mom'],
    ]],
    ['a3', '할머니댁 추석', '🌕', [
      ['#FDE68A', '#B45309', '🌕', '보름달 소원 빌기', 'dad'], ['#FECDD3', '#E11D48', '🥟', '송편 만들기', 'son'],
      ['#D9F99D', '#65A30D', '🌾', '할머니댁 논길 산책', 'mom'],
    ]],
    ['a4', '우리집 일상', '🏡', [
      ['#FED7AA', '#EA580C', '🧁', '주말 베이킹', 'mom'], ['#E9D5FF', '#9333EA', '🧩', '1000피스 퍼즐 완성', 'son'],
      ['#BAE6FD', '#0284C7', '🚲', '한강 자전거', 'dad'], ['#FBCFE8', '#BE185D', '🐶', '옆집 강아지 산책', 'son'],
      ['#CCFBF1', '#0D9488', '🌱', '방울토마토 싹이 났어요', 'mom'],
    ]],
  ];
  albums.forEach(([id, title, emoji, photos], ai) => {
    const photoIds: string[] = [];
    photos.forEach(([c1, c2, em, caption, by], pi) => {
      const pid = `${id}p${pi}`;
      photoIds.push(pid);
      const portrait = pi % 3 === 1;
      const w = portrait ? 900 : 1200, h = portrait ? 1200 : 900;
      const img = scene(c1, c2, em, dots(10, '#fff'), w, h);
      put('photos', pid, { albumId: id, thumb: img, fullUrl: img, w, h, caption, by: by ?? 'dad', at: now - (ai * 20 + pi) * 24 * H, takenAt: now - (ai * 20 + pi) * 24 * H, hearts: pi % 2 ? ['mom', 'son'] : ['dad'] });
    });
    put('albums', id, { title, emoji, coverThumb: db.photos[photoIds[0]].thumb, count: photos.length, createdBy: 'mom', at: now - ai * 20 * 24 * H });
  });

  return db;
}
