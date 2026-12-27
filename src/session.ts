import type { Bank } from './data';
import { isDue } from './srs';
import type { AppState, Entry } from './types';
import { dayKey, shuffle } from './utils';

export function dueWords(s: AppState, bank: Bank): Entry[] {
  const today = dayKey();
  return Object.entries(s.cards)
    .filter(([w, r]) => bank.entries.has(w) && !bank.busy?.has(w) && isDue(r, today))
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
    .map(([w]) => bank.entries.get(w)!);
}

/** Words with content the child has not started, in curriculum order. */
export function unlearned(s: AppState, bank: Bank): Entry[] {
  return bank.curriculum.filter(e => !s.cards[e.word] && !bank.busy?.has(e.word));
}

/**
 * Today's plan: overdue reviews first (capped, then shuffled so they mix),
 * then new words. Confusable pairs (quite/quiet) are never introduced on the
 * same day as each other.
 */
export function planToday(s: AppState, bank: Bank, newCount: number) {
  const due = dueWords(s, bank);
  const reviews = shuffle(due.slice(0, s.settings.reviewCap));
  const today = dayKey();
  const learnedToday = new Set(Object.entries(s.cards).filter(([, r]) => r.added === today).map(([w]) => w));
  const news: Entry[] = [];
  for (const e of unlearned(s, bank)) {
    if (news.length >= newCount) break;
    const conf = (e.full?.confuse ?? []).map(c => c[0]);
    const clash = conf.some(c => learnedToday.has(c) || news.some(n => n.word === c));
    if (!clash) news.push(e);
  }
  return { reviews, news, dueTotal: due.length };
}

/** Rough minutes: ~8 s per review, ~70 s per new word (card + quiz). */
export function estimateMinutes(reviews: number, news: number) {
  return Math.max(1, Math.round((reviews * 8 + news * 70) / 60));
}
