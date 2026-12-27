import { setState } from './store';
import type { AppState, Resume } from './types';
import { dayKey } from './utils';

// Where the child stopped in an unfinished practice, so leaving the page (or
// iPadOS closing the app in the background) does not mean starting over.

export function saveResume(key: string, i: number, n: number, data: unknown) {
  setState(s => ({ ...s, resume: { ...s.resume, [key]: { day: dayKey(), i, n, data } } }));
}

export function clearResume(key: string) {
  setState(s => {
    if (!s.resume?.[key]) return s;
    const resume = { ...s.resume };
    delete resume[key];
    return { ...s, resume };
  });
}

/** `today`: only if it was left today, for practice whose word list changes every day. */
export function getResume(s: AppState, key: string, today = false): Resume | undefined {
  const r = s.resume?.[key];
  return r && (!today || r.day === dayKey()) ? r : undefined;
}

/** The class list left unfinished today, if any. */
export function pausedWeek(s: AppState): string | undefined {
  const today = dayKey();
  const k = Object.keys(s.resume ?? {}).find(x => x.startsWith('week:') && s.resume![x].day === today);
  return k?.split(':')[1];
}
