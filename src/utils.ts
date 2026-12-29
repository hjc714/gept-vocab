import type { Word } from './types';

/** Local calendar day as YYYY-MM-DD (never UTC). */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86400000);
}

export function shuffle<T>(a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export function sample<T>(a: T[], n: number): T[] { return shuffle(a).slice(0, n); }

/** Forms of a word that may appear in sentences (taught, knives, quicker…). */
export function variants(w: Pick<Word, 'word' | 'forms'>): string[] {
  const base = [w.word];
  Object.values(w.forms || {}).forEach(v => {
    const m = String(v).match(/[A-Za-z][A-Za-z' ]*[A-Za-z]/);
    // keep real word forms (taught, knives, air conditioners), skip phrases like "a glass of milk"
    if (m && (w.word.includes(' ') || !m[0].trim().includes(' '))) base.push(m[0].trim());
  });
  const out = new Set<string>();
  base.forEach(b => {
    out.add(b);
    if (!b.includes(' ')) ['s', 'es', 'ed', 'd', 'ing', 'ly', 'er', 'est'].forEach(s => out.add(b + s));
    if (/y$/.test(b)) ['ies', 'ied', 'ier', 'iest'].forEach(s => out.add(b.slice(0, -1) + s));
    if (/e$/.test(b)) out.add(b.slice(0, -1) + 'ing');
    if (/[^aeiou][aeiou][bdgmnprt]$/.test(b)) { out.add(b + b.slice(-1) + 'ing'); out.add(b + b.slice(-1) + 'ed'); }
  });
  return [...out].sort((a, b) => b.length - a.length);
}

export function variantRegex(w: Pick<Word, 'word' | 'forms'>): RegExp {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('\\b(' + variants(w).map(esc).join('|') + ')\\b', 'i');
}

/** Split a sentence around the target word: [before, match, after] or null. */
export function findTarget(sentence: string, w: Pick<Word, 'word' | 'forms'>): [string, string, string] | null {
  const m = sentence.match(variantRegex(w));
  if (!m || m.index === undefined) return null;
  return [sentence.slice(0, m.index), m[0], sentence.slice(m.index + m[0].length)];
}

/** IPA to KK symbols; same rules as ipa_to_kk in tools/check_words.py. */
function toKK(ipa: string): string {
  return ipa
    .replace(/i(?![ːə])(?=$|\s)/g, 'ɪ').replaceAll('eɪ', 'Ⓔ').replaceAll('oʊ', 'Ⓞ')
    .replaceAll('e', 'ɛ').replaceAll('Ⓔ', 'e').replaceAll('Ⓞ', 'o')
    .replaceAll('ː', '').replaceAll('ɡ', 'g').replaceAll('ˈ', 'ˋ').replaceAll('ˌ', 'ˏ');
}

/** Phonetic spelling with a dot between syllables: [əd·ˋvɛn·tʃɚ]. */
export function phonetic(ipa: string, kind: 'kk' | 'ipa'): string {
  const split = ipa
    .replace(/([^\s.])(?=[ˈˌ])/g, '$1.')            // a stress mark starts a syllable
    .replace(/(aɪ|aʊ|ɔɪ)(?=[əɚ])/g, '$1.');         // lion, tower
  const t = (kind === 'kk' ? toKK(split) : split).replaceAll('.', '·');
  return kind === 'kk' ? `[${t}]` : `/${t}/`;
}

export const letters = (s: string) => s.replace(/[^A-Za-z]/g, '').toLowerCase();
