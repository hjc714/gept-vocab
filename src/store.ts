import { useSyncExternalStore } from 'react';
import type { AppState, DayStat, Settings } from './types';
import { addDays, dayKey } from './utils';

const KEY = 'gept-vocab-v1';

export const defaultSettings: Settings = {
  phonetic: 'kk', newPerDay: 10, reviewCap: 100, slow: false, examDate: '', pin: '', mode: 'auto',
};

function fresh(): AppState {
  return { v: 1, cards: {}, days: {}, settings: { ...defaultSettings }, placementDone: false };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      return { ...fresh(), ...s, settings: { ...defaultSettings, ...s.settings } };
    }
  } catch { /* fall through */ }
  return fresh();
}

let state: AppState = load();
const subs = new Set<() => void>();

export function getState() { return state; }

export function setState(fn: (s: AppState) => AppState) {
  state = fn(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  subs.forEach(f => f());
}

const subscribe = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
const snapshot = () => state;

export function useStore(): AppState {
  return useSyncExternalStore(subscribe, snapshot);
}

export function replaceState(s: AppState) { setState(() => ({ ...fresh(), ...s, settings: { ...defaultSettings, ...s.settings } })); }
export function resetAll() { setState(() => ({ ...fresh(), settings: { ...state.settings } })); }

export function updateSettings(p: Partial<Settings>) {
  setState(s => ({ ...s, settings: { ...s.settings, ...p } }));
}

export function bumpDay(p: Partial<DayStat>) {
  const k = dayKey();
  setState(s => {
    const d: DayStat = s.days[k] ?? { reviews: 0, newWords: 0, correct: 0, total: 0, seconds: 0 };
    const n = { ...d };
    (Object.keys(p) as (keyof DayStat)[]).forEach(f => { n[f] = d[f] + (p[f] ?? 0); });
    return { ...s, days: { ...s.days, [k]: n } };
  });
}

/** Consecutive study days ending today (or yesterday if today not yet done). */
export function streak(s: AppState): number {
  const active = (k: string) => (s.days[k]?.total ?? 0) > 0;
  let k = dayKey();
  if (!active(k)) k = addDays(k, -1);
  let n = 0;
  while (active(k)) { n++; k = addDays(k, -1); }
  return n;
}

// Ask the browser not to evict our data (iPad clears site data of unused sites).
try { navigator.storage?.persist?.(); } catch { /* ignore */ }
