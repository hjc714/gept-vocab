import type { Bank } from './data';
import { idbGet, idbSet } from './idb';
import type { AppState, Entry, WeekMark } from './types';
import { dayKey, daysBetween } from './utils';

/**
 * Weekly class lists. The site only carries them encrypted; the parent enters
 * the passphrase once and the app then picks up each new week by itself.
 */
export interface WeekItem {
  /** number on the paper sheet, when it differs from the position */
  n?: number;
  /** already right on an earlier class test: introduced last */
  k?: 1;
  en: string; zh: string; say?: string; ipa?: string; kk?: string; /** spelling split into syllables */ sy?: string;
  e: string; s: [string, string]; note?: string;
}
/** `test` is empty when it is not known yet whether or when the list is tested. */
export interface Week { id: string; title: string; note?: string; test: string; items: WeekItem[] }
export type WeekStatus = 'ok' | 'locked' | 'badpass' | 'offline';

interface Sealed { v: number; iter: number; salt: string; iv: string; data: string }

const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

async function open(o: Sealed, pass: string): Promise<Week[]> {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalize(pass)), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(o.salt), iterations: o.iter }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(o.iv) }, key, bytes(o.data));
  return JSON.parse(new TextDecoder().decode(plain)) as Week[];
}

/** Lists saved on this device, usable offline. */
export async function savedWeeks(): Promise<Week[]> {
  try { return (await idbGet<Week[]>('weeks')) ?? []; } catch { return []; }
}

/** Fetch the newest lists. Pass `entered` to try a passphrase the parent just typed. */
export async function syncWeeks(entered?: string): Promise<{ status: WeekStatus; weeks?: Week[] }> {
  const pass = entered ?? await idbGet<string>('weekPass').catch(() => undefined);
  if (!pass) return { status: 'locked' };
  let o: Sealed;
  try {
    const r = await fetch('data/weeks.enc.json', { cache: 'no-store' });
    if (!r.ok) return { status: 'offline' };
    o = await r.json() as Sealed;
  } catch { return { status: 'offline' }; }
  try {
    if (!entered && await idbGet<string>('weekIv') === o.iv) return { status: 'ok' }; // nothing new
    const weeks = await open(o, pass);
    await idbSet('weeks', weeks);
    await idbSet('weekPass', pass);
    await idbSet('weekIv', o.iv);
    return { status: 'ok', weeks };
  } catch { return { status: 'badpass' }; }
}

export const sayOf = (it: WeekItem) => it.say ?? it.en;

/** Add the class phrases to the bank, so they come back in long-term review after the test. */
export function withWeeks(bank: Bank, weeks: Week[], today = dayKey()): Bank {
  const entries = new Map(bank.entries);
  const busy = new Set<string>();
  for (const w of weeks) for (const it of w.items) {
    const word = sayOf(it);
    if (w.test >= today) busy.add(word);
    if (entries.has(word)) continue;
    const e: Entry = {
      word, pos: '', zh: it.zh, zhFull: it.zh, custom: true,
      full: {
        word, pos: '', zh: it.zh, ipa: it.ipa ?? '', kk: it.kk ?? '', syll: it.sy ?? word, emoji: it.e, theme: '', tier: 2,
        tip: it.note, sentences: [{ en: it.s[0], zh: it.s[1], g: '', pic: it.e }],
      },
    };
    entries.set(word, e);
  }
  return { ...bank, entries, busy };
}

/** Still to be tested, dated or not. */
export const isOpen = (w: Week, today = dayKey()) => !w.test || w.test >= today;

/** Upcoming tests first (nearest first), then undated lists, then past ones (newest first). */
export function sortWeeks(weeks: Week[], today = dayKey()): Week[] {
  const up = weeks.filter(w => w.test >= today).sort((a, b) => a.test.localeCompare(b.test) || a.id.localeCompare(b.id));
  const undated = weeks.filter(w => !w.test);
  const past = weeks.filter(w => w.test && w.test < today).sort((a, b) => b.test.localeCompare(a.test) || b.id.localeCompare(a.id));
  return [...up, ...undated, ...past];
}

const UNDATED_NEW = 5;

export const marksOf = (s: AppState, id: string): Record<string, WeekMark> => s.weeks?.[id] ?? {};

/**
 * What to do today: new words spread so that two days before the test are left
 * for review, plus earlier words that are due. On the last two days, everything.
 * Without a date: a few new words a day, and words drop out once well known.
 */
export function todayItems(w: Week, marks: Record<string, WeekMark>, today = dayKey()): WeekItem[] {
  const left = w.test ? daysBetween(today, w.test) : Infinity;
  if (left < 0) return [];
  if (left <= 1) return w.items.filter(it => marks[it.en]?.last !== today);
  const fresh = w.items.filter(it => !marks[it.en]);
  const unseen = [...fresh.filter(it => !it.k), ...fresh.filter(it => it.k)];
  const startedToday = w.items.filter(it => marks[it.en]?.first === today).length;
  const quota = (w.test ? Math.ceil((unseen.length + startedToday) / Math.max(1, left - 2)) : UNDATED_NEW) - startedToday;
  const back = w.items.filter(it => {
    const m = marks[it.en];
    return m && m.last < today && (w.test || !m.ok || m.box < 3) && (!m.ok || daysBetween(m.last, today) >= m.box);
  });
  return [...back, ...unseen.slice(0, Math.max(0, quota))];
}

export function mark(m: WeekMark | undefined, ok: boolean, today = dayKey()): WeekMark {
  if (!m) return { box: 1, last: today, first: today, ok };
  if (m.last === today) return { ...m, ok };
  return { ...m, box: ok ? Math.min(3, m.box + 1) : 1, last: today, ok };
}

/** Words to spell next: only ones already met; half-learned spellings first. */
export function spellItems(w: Week, marks: Record<string, WeekMark>, today = dayKey(), n = 10): WeekItem[] {
  const open = w.items.filter(it => marks[it.en] && (marks[it.en].sp ?? 0) < 2 && marks[it.en].spDay !== today);
  return [...open.filter(it => marks[it.en].sp), ...open.filter(it => !marks[it.en].sp)].slice(0, n);
}

/** One step up a day at most, so "typed from memory" means remembered from an earlier day. */
export function markSpell(m: WeekMark, ok: boolean, hinted: boolean, today = dayKey()): WeekMark {
  const sp = m.sp ?? 0;
  if (!ok) return { ...m, sp: Math.max(0, sp - 1), spDay: today };
  if (hinted || m.spDay === today) return { ...m, spDay: today };
  return { ...m, sp: Math.min(2, sp + 1), spDay: today };
}

export function dateLabel(key: string): string {
  if (!key) return '日期未定';
  const [y, m, d] = key.split('-').map(Number);
  return `${m}/${d}（${'日一二三四五六'[new Date(y, m - 1, d).getDay()]}）`;
}
