export type MemberId = 'dad' | 'mom' | 'son';
export const MEMBER_IDS: MemberId[] = ['dad', 'mom', 'son'];

export interface Member {
  id: MemberId;
  name: string;
  emoji: string;
  color: string;
  email?: string;
}

export interface FamilyConfig {
  familyName: string;
  emails: string[];
  members: Record<MemberId, Member>;
  createdAt: number;
}

export type Category = 'school' | 'academy' | 'work' | 'family' | 'anniv' | 'hospital' | 'etc';

export const CATEGORIES: Record<Category, { label: string; emoji: string }> = {
  school: { label: '학교', emoji: '🏫' },
  academy: { label: '학원', emoji: '📚' },
  work: { label: '회사', emoji: '💼' },
  family: { label: '가족', emoji: '🏡' },
  anniv: { label: '기념일', emoji: '🎉' },
  hospital: { label: '병원', emoji: '🏥' },
  etc: { label: '기타', emoji: '📌' },
};

export interface Comment {
  id: string;
  by: MemberId;
  text: string;
  at: number;
}

export interface CheckItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CalEvent {
  id: string;
  title: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD (포함)
  allDay: boolean;
  startTime?: string; // HH:mm
  endTime?: string;
  members: MemberId[];
  category: Category;
  place?: string;
  memo?: string;
  dday?: boolean;
  /** 알림: 없음(undefined)=기본 설정, -1=끔, 그 외 몇 분 전 (1440=하루 전 저녁 8시) */
  remind?: number | null;
  checklist: CheckItem[];
  comments: Comment[];
  reactions: Record<string, MemberId[]>;
  createdBy: MemberId;
  createdAt: number;
  updatedBy?: MemberId;
  updatedAt?: number;
}

export interface RoutineException {
  type: 'cancel' | 'change';
  startTime?: string;
  endTime?: string;
  note?: string;
}

export interface Routine {
  id: string;
  title: string;
  emoji: string;
  color: string;
  member: MemberId;
  days: number[]; // 0=일 … 6=토
  startTime: string;
  endTime: string;
  place?: string;
  teacher?: string;
  phone?: string;
  supplies?: string;
  pickup?: MemberId | '';
  from?: string;
  until?: string;
  memo?: string;
  exceptions: Record<string, RoutineException>;
  createdBy: MemberId;
  createdAt: number;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  emoji?: string;
  pinned: boolean;
  important: boolean;
  by: MemberId;
  at: number;
  readBy: MemberId[];
  comments: Comment[];
}

export interface PhotoRef {
  thumb: string;
  fullId?: string;
  fullUrl?: string;
  w: number;
  h: number;
}

export interface Message {
  id: string;
  by: MemberId;
  text?: string;
  sticker?: string;
  photo?: PhotoRef;
  at: number;
}

export interface Album {
  id: string;
  title: string;
  emoji: string;
  coverThumb?: string;
  count: number;
  createdBy: MemberId;
  at: number;
}

export interface Photo extends PhotoRef {
  id: string;
  albumId: string;
  caption?: string;
  by: MemberId;
  at: number;
  takenAt?: number;
  hearts: MemberId[];
}
