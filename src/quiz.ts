import type { Bank } from './data';
import type { CardRec, Entry, Mode, QType } from './types';
import { brief, briefText, meanings } from './senses';
import { findTarget, shuffle } from './utils';

export interface Question {
  type: QType;
  entry: Entry;
  /** choice / listen: 4 options, `answer` is the correct index */
  options?: string[];
  answer?: number;
  /** spelling: the text to spell; cloze: the missing form */
  target?: string;
  /** spelling: letters given at the start, so that only one word fits the Chinese */
  lead?: number;
  /** heard only, and another word sounds the same: show the meaning too */
  sameSound?: boolean;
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
  const own = meanings(e);
  const pool = bank.all.filter(x => x.word !== e.word && x.zh && !(field === 'word' && soundsLike(x, e)) && !meanings(x).some(m => own.includes(m)));
  // options that look alike: same parts of speech, or at least the same main one
  const kinds = (x: Entry) => brief(x, 2).map(s => s.pos).join();
  const alike = pool.filter(x => kinds(x) === kinds(e));
  const same = pool.filter(x => mainPos(x.pos) === p);
  const from = [alike, same].find(l => l.length >= n * 3) ?? pool;
  // he and him read the same in Chinese: never show one option twice
  return [...new Set(shuffle(from).map(x => (field === 'zh' ? briefText(x, '\n', !!e.pos) : x.word)))].slice(0, n);
}

const sound = (x: Entry) => x.full?.ipa.replaceAll('.', '');
const soundsLike = (a: Entry, b: Entry) => a.word !== b.word && !!sound(a) && sound(a) === sound(b);

/** One letter, or more when a word of the same meaning also fits: refuse / reject. */
function leadOf(bank: Bank, e: Entry): number {
  const own = meanings(e), pos = e.pos.split('/');
  const word = e.word.toLowerCase();
  let n = 1;
  for (const x of bank.all) {
    const w = x.word.toLowerCase();
    if (w === word || w.length !== word.length || w[0] !== word[0]) continue;
    if (!x.pos.split('/').some(p => pos.includes(p)) || !meanings(x).some(m => own.includes(m))) continue;
    let k = 0;
    while (w[k] === word[k]) k++;
    n = Math.max(n, k + 1);
  }
  return n;
}

export function makeQuestion(bank: Bank, entry: Entry, type: QType, rec?: CardRec): Question {
  // a phrase among single words would give itself away by its length
  if (type === 'listen' && entry.custom) type = 'choice';
  if (type === 'choice' || type === 'listen') {
    const field = type === 'choice' ? 'zh' : 'word';
    const right = field === 'zh' ? briefText(entry, '\n') : entry.word;
    const opts = shuffle([right, ...distractors(bank, entry, 3, field)]);
    return { type, entry, options: opts, answer: opts.indexOf(right) };
  }
  if (type === 'cloze' && entry.full) {
    for (const s of shuffle(entry.full.sentences)) {
      const t = findTarget(s.en, entry.full);
      if (t) return { type, entry, target: t[1], input: 'keys', lead: 1, cloze: { before: t[0], after: t[2], zh: s.zh } };
    }
    type = 'spellAudio';
  }
  const input = (rec?.stability ?? 0) < 8 ? 'tiles' : 'keys';
  if (type === 'spellZh') return { type, entry, target: entry.word, input, lead: leadOf(bank, entry) };
  return { type, entry, target: entry.word, input, sameSound: bank.all.some(x => soundsLike(x, entry)) };
}
