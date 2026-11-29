import type { Routine, RoutineException } from '../data/types';
import { parseYmd, toMin } from './dates';

export interface RoutineInstance {
  routine: Routine;
  date: string;
  startTime: string;
  endTime: string;
  exception?: RoutineException;
  cancelled: boolean;
}

export function routineActiveOn(r: Routine, date: string): boolean {
  if (r.from && date < r.from) return false;
  if (r.until && date > r.until) return false;
  return r.days.includes(parseYmd(date).getDay());
}

/** 특정 날짜의 루틴 목록 (이번 주 예외 반영) */
export function routinesOn(routines: Routine[], date: string, opts: { includeCancelled?: boolean } = {}): RoutineInstance[] {
  const out: RoutineInstance[] = [];
  for (const r of routines) {
    if (!routineActiveOn(r, date)) continue;
    const ex = r.exceptions?.[date];
    const cancelled = ex?.type === 'cancel';
    if (cancelled && !opts.includeCancelled) continue;
    out.push({
      routine: r,
      date,
      startTime: ex?.type === 'change' && ex.startTime ? ex.startTime : r.startTime,
      endTime: ex?.type === 'change' && ex.endTime ? ex.endTime : r.endTime,
      exception: ex,
      cancelled,
    });
  }
  return out.sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
}
