import { fsrs, createEmptyCard, Rating, type Card, type Grade } from 'ts-fsrs';
import type { Answer, CardRec } from './types';
import { dayKey } from './utils';

// FSRS (the algorithm modern Anki uses). Intervals are whole days: a child
// sees a card again on a later day, never "in 10 minutes".
const scheduler = fsrs({
  request_retention: 0.9,
  maximum_interval: 365,
  enable_fuzz: true,
  enable_short_term: false,
});

export { Rating };

function toCard(r: CardRec): Card {
  return {
    due: new Date(r.due), stability: r.stability, difficulty: r.difficulty,
    scheduled_days: r.scheduled_days, learning_steps: r.learning_steps,
    reps: r.reps, lapses: r.lapses, state: r.state as Card['state'],
    last_review: r.last_review ? new Date(r.last_review) : undefined,
  };
}

export function review(rec: CardRec | undefined, grade: Grade, now = new Date()): CardRec {
  const card = rec ? toCard(rec) : createEmptyCard(now);
  const { card: c } = scheduler.next(card, now, grade);
  return {
    due: c.due.toISOString(), stability: c.stability, difficulty: c.difficulty,
    scheduled_days: c.scheduled_days, learning_steps: c.learning_steps,
    reps: c.reps, lapses: c.lapses, state: c.state,
    last_review: c.last_review ? c.last_review.toISOString() : now.toISOString(),
    added: rec?.added ?? dayKey(now),
  };
}

const LIMIT: Record<Answer['type'], number> = { choice: 10000, listen: 10000, spellZh: 25000, spellAudio: 25000, cloze: 30000 };

/** Turn a quiz answer into a rating, so the child never has to rate themselves. */
export function gradeOf(a: Answer, rec?: CardRec): Grade {
  if (!a.correct) return Rating.Again;
  if (a.hinted || a.ms > LIMIT[a.type]) return Rating.Hard;
  const typed = a.type === 'spellZh' || a.type === 'spellAudio' || a.type === 'cloze';
  if (typed && a.ms < 8000 && (rec?.stability ?? 0) > 10) return Rating.Easy;
  return Rating.Good;
}

export function isDue(rec: CardRec, today = dayKey()): boolean {
  return dayKey(new Date(rec.due)) <= today;
}

/** 0 not started · 1 learning · 2 familiar · 3 mastered */
export function level(rec?: CardRec): 0 | 1 | 2 | 3 {
  if (!rec) return 0;
  if (rec.stability >= 21) return 3;
  if (rec.stability >= 7) return 2;
  return 1;
}

export const isLeech = (rec?: CardRec) => !!rec && rec.lapses >= 4;
