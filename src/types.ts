export interface Sentence { en: string; zh: string; g: string; pic: string }

/** A word with full learning content (example sentences etc.). */
export interface Word {
  word: string; pos: string; zh: string;
  ipa: string; kk: string; syll: string;
  emoji: string; theme: string; tier: number;
  forms?: Record<string, string>;
  colloc?: [string, string][];
  confuse?: [string, string][];
  derived?: [string, string][];
  tip?: string;
  sentences: Sentence[];
}

/** Every headword in the official list; `full` is set when content exists. */
export interface Entry { word: string; pos: string; zh: string; zhFull?: string; full?: Word; /** from a weekly class list, not the official list */ custom?: boolean }

export type Mode = 'auto' | 'listenSpell' | 'zhSpell' | 'enChoice';

export type QType = 'choice' | 'listen' | 'spellZh' | 'spellAudio' | 'cloze';

export interface CardRec {
  due: string; stability: number; difficulty: number; scheduled_days: number;
  learning_steps: number; reps: number; lapses: number; state: number;
  last_review?: string; added: string;
}

export interface DayStat { reviews: number; newWords: number; correct: number; total: number; seconds: number }

export interface Settings {
  phonetic: 'kk' | 'ipa';
  newPerDay: number;
  reviewCap: number;
  slow: boolean;
  examDate: string;
  pin: string;
  mode: Mode;
}

/** Progress of one word in a weekly class list. Days are YYYY-MM-DD. */
export interface WeekMark {
  box: number; first: string; last: string; ok: boolean;
  /** spelling, kept apart from the class test: 0 not yet · 1 with letter tiles · 2 typed from memory */
  sp?: number;
  spDay?: string;
}

/** An unfinished practice: question i of n, plus what is needed to carry on. */
export interface Resume { day: string; i: number; n: number; data: unknown }

export interface AppState {
  v: 1;
  cards: Record<string, CardRec>;
  days: Record<string, DayStat>;
  settings: Settings;
  placementDone: boolean;
  weeks?: Record<string, Record<string, WeekMark>>;
  resume?: Record<string, Resume>;
}

export interface Answer { correct: boolean; hinted: boolean; ms: number; type: QType }
