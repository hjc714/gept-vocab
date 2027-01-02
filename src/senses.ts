import type { Entry } from './types';

/** One part of speech with its meanings: n. 禮物；現在 */
export interface Sense { pos: string; zh: string[] }

const TAG = '(?:noun|verb|adj|adv|prep|conj|pron|aux|num|det|art|interj|inf|n|v)\\.?';
const LEAD = new RegExp(`^(${TAG}(?:/${TAG})*)\\s+`);
const TAIL = /\s+(noun|verb|名詞|動詞)$/;
const SHORT: Record<string, string> = { noun: 'n.', verb: 'v.', 名詞: 'n.', 動詞: 'v.' };
const norm = (p: string) => SHORT[p] ?? (p.endsWith('.') ? p : `${p}.`);
const split = (p: string) => p.split('/').filter(Boolean).map(norm);
const cache = new WeakMap<Entry, Sense[]>();

/**
 * The list writes "adj. 出席的、現在的；noun 禮物；現在", or just "錯誤；出差錯" for
 * an n./v. word, in the same order as its parts of speech. Sort that out.
 */
export function senses(e: Entry): Sense[] {
  const hit = cache.get(e);
  if (hit) return hit;
  const groups: { pos: string[]; segs: string[] }[] = [];
  const tails: [string, string][] = [];
  for (const raw of (e.full?.zh ?? e.zhFull ?? e.zh).split('；')) {
    let t = raw.trim().replace(/\s+adv\.$/, ''); // a stray tag in the list
    if (!t) continue;
    const end = t.match(TAIL);
    if (end) { tails.push([t.replace(TAIL, ''), norm(end[1])]); t = t.replace(TAIL, ''); }
    const m = t.match(LEAD);
    if (m) groups.push({ pos: split(m[1]), segs: [t.slice(m[0].length)] });
    else if (groups.length) groups[groups.length - 1].segs.push(t);
    else groups.push({ pos: split(e.full?.pos ?? e.pos), segs: [t] });
  }
  const out: Sense[] = [];
  const add = (pos: string, zh: string) => {
    const s = out.find(x => x.pos === pos);
    if (!s) out.push({ pos, zh: [zh] });
    else if (!s.zh.includes(zh)) s.zh.push(zh);
  };
  for (const { pos, segs } of groups) {
    const all = pos[0] === 'num.' ? 'num.' : pos.slice(0, 2).join('/');
    segs.forEach((z, i) => {
      const tail = tails.find(x => x[0] === z)?.[1];
      if (tail) add(tail, z);
      else if (pos.length === segs.length) add(pos[i], z);
      else if (pos.includes('adj.') && /的$/.test(z)) add('adj.', z);
      else if (pos.includes('adv.') && /地$/.test(z)) add('adv.', z);
      else add(all, z);
    });
  }
  cache.set(e, out);
  return out;
}

/** The first meaning of each part of speech, short enough for a question. */
export const brief = (e: Entry, max = 3): Sense[] => senses(e).slice(0, max).map(s => ({ pos: s.pos, zh: [s.zh[0]] }));

/** For lists and answer buttons; `tags` off when the other options have none. */
export const briefText = (e: Entry, sep: string, tags = true) => brief(e, 2).map(s => (tags && s.pos ? `${s.pos} ` : '') + s.zh[0]).join(sep);

/** Notes for near-synonyms the child mixes up. */
export const USAGE: Record<string, string> = {
  afraid: 'scared 也是「害怕的」，意思一樣。不同的是 afraid 不能放在名詞前面：a scared boy（一個害怕的男孩）',
};

/** Every single meaning, to tell whether two words could both be right. */
export const meanings = (e: Entry): string[] =>
  senses(e).flatMap(s => s.zh).flatMap(z => z.split('、')).map(z => z.replace(/[（(].*?[）)]/g, '').replace(/的$/, '').trim()).filter(Boolean);
