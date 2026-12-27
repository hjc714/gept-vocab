import { idbGet, idbSet } from './idb';
import type { Entry, Word } from './types';

/**
 * The word data file. The full file (LTTC list + all content) is made on the
 * parent's computer and imported on the iPad; it is never put on the website.
 * The website only carries a 50-word demo with our own content.
 */
export interface DataFile {
  format: 'gept-vocab-data';
  version: string;
  /** [word, pos, short Chinese for quizzes, full Chinese] */
  list: [string, string, string, string?][];
  themes: Record<string, string>;
  /** content words in curriculum order */
  words: Word[];
}

export interface Bank {
  entries: Map<string, Entry>;
  all: Entry[];
  curriculum: Entry[];
  themes: Record<string, string>;
  demo: boolean;
  version: string;
  /** words in a class list whose test is still to come: practised there, not on the home screen */
  busy?: Set<string>;
}

export function isDataFile(d: unknown): d is DataFile {
  const x = d as DataFile;
  return !!x && x.format === 'gept-vocab-data' && Array.isArray(x.list) && Array.isArray(x.words);
}

export function buildBank(d: DataFile, demo: boolean): Bank {
  const entries = new Map<string, Entry>();
  const all: Entry[] = [];
  for (const [word, pos, zh, zhFull] of d.list) {
    const e: Entry = { word, pos, zh, zhFull: zhFull || zh };
    entries.set(word, e);
    all.push(e);
  }
  const curriculum: Entry[] = [];
  for (const w of d.words) {
    let e = entries.get(w.word);
    if (!e) { e = { word: w.word, pos: w.pos, zh: w.zh, zhFull: w.zh }; entries.set(w.word, e); all.push(e); }
    e.full = w;
    curriculum.push(e);
  }
  return { entries, all, curriculum, themes: d.themes, demo, version: d.version };
}

export async function loadBank(): Promise<Bank> {
  try {
    const d = await idbGet<DataFile>('data');
    if (d && isDataFile(d)) return buildBank(d, false);
  } catch { /* IndexedDB unavailable → demo */ }
  const demo = await fetch('data/demo.json').then(r => r.json());
  return buildBank(demo as DataFile, true);
}

export async function saveData(d: DataFile) { await idbSet('data', d); }
export async function getSavedData() { try { return await idbGet<DataFile>('data'); } catch { return undefined; } }
