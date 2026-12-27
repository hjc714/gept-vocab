import type { Bank } from './data';
import type { CardRec, Entry, Mode, QType } from './types';
import { findTarget, sample, shuffle } from './utils';

export interface Question {
  type: QType;
  entry: Entry;
  /** choice / listen: 4 options, `answer` is the correct index */
  options?: string[];
  answer?: number;
  /** spelling: the text to spell; cloze: the missing form */
  target?: string;
  /** spelling input style */
  input?: 'tiles' | 'keys';
  /** cloze sentence parts */
  cloze?: { before: string; after: string; zh: string };
}

/** Which question type to ask, by mode and how well the word is known. */
export function pickType(mode: Mode, rec: CardRec | undefined, entry: Entry, isNew: boolean): QType {
  if (mode === 'listenSpell') return 'spellAudio';
  if (mode === 'zhSpell') return 'spellZh';
  if (mode === 'enChoice') return 'choice';
  const s = rec?.stability ?? 0;
  const coin = Math.random() < 0.5;
  if (isNew || s < 4) return coin ? 'choice' : 'listen';
  if (s < 15) return coin ? 'spellZh' : 'spellAudio';
  if (entry.full && coin) return 'cloze';
  return 'spellAudio';
}

function mainPos(pos: string) { return pos.split('/')[0].replace('.', '').replace('noun', 'n').replace('verb', 'v'); }

function distractors(bank: Bank, e: Entry, n: number, field: 'zh' | 'word'): string[] {
  const p = mainPos(e.pos);
  const pool = bank.all.filter(x => x.word !== e.word && x.zh && x.zh !== e.zh && !x.zh.includes(e.zh) && !e.zh.includes(x.zh));
  const same = pool.filter(x => mainPos(x.pos) === p);
  const picked = sample(same.length >= n * 3 ? same : pool, n);
  return picked.map(x => (field === 'zh' ? x.zh : x.word));
}

export function makeQuestion(bank: Bank, entry: Entry, type: QType, rec?: CardRec): Question {
  // a phrase among single words would give itself away by its length
  if (type === 'listen' && entry.custom) type = 'choice';
  if (type === 'choice' || type === 'listen') {
    const field = type === 'choice' ? 'zh' : 'word';
    const right = field === 'zh' ? entry.zh : entry.word;
    const opts = shuffle([right, ...distractors(bank, entry, 3, field)]);
    return { type, entry, options: opts, answer: opts.indexOf(right) };
  }
  if (type === 'cloze' && entry.full) {
    for (const s of shuffle(entry.full.sentences)) {
      const t = findTarget(s.en, entry.full);
      if (t) return { type, entry, target: t[1], input: 'keys', cloze: { before: t[0], after: t[2], zh: s.zh } };
    }
    type = 'spellAudio';
  }
  const input = (rec?.stability ?? 0) < 8 ? 'tiles' : 'keys';
  return { type, entry, target: entry.word, input };
}
