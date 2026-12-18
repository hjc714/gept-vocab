import { useEffect, useMemo, useRef, useState } from 'react';
import { Feedback } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { QuestionView } from '../components/QuestionView';
import { Speller } from '../components/Speller';
import { WordCard } from '../components/WordCard';
import type { Bank } from '../data';
import { makeQuestion, pickType, type Question } from '../quiz';
import { say } from '../speech';
import { gradeOf, Rating, review } from '../srs';
import { bumpDay, getState, setState, streak, useStore } from '../store';
import type { Answer, Entry, Mode } from '../types';
import { shuffle } from '../utils';

type Step =
  | { kind: 'learn'; entry: Entry }
  | { kind: 'q'; entry: Entry; isNew: boolean; retry?: boolean };

function buildSteps(reviews: Entry[], news: Entry[]): Step[] {
  const steps: Step[] = reviews.map(entry => ({ kind: 'q', entry, isNew: false }));
  for (let i = 0; i < news.length; i += 5) {
    const batch = news.slice(i, i + 5);
    batch.forEach(entry => steps.push({ kind: 'learn', entry }));
    shuffle(batch).forEach(entry => steps.push({ kind: 'q', entry, isNew: true }));
  }
  return steps;
}

export function Session({ bank, reviews, news, mode, onExit }: {
  bank: Bank; reviews: Entry[]; news: Entry[]; mode: Mode; onExit: () => void;
}) {
  const s = useStore();
  const [steps, setSteps] = useState<Step[]>(() => buildSteps(reviews, news));
  const [idx, setIdx] = useState(0);
  const [fb, setFb] = useState<null | { correct: boolean; shown?: string }>(null);
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [checking, setChecking] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const tally = useRef({ right: 0, total: 0, news: 0, reviews: 0 });
  const started = useRef(Date.now());

  // add study time when leaving the session
  useEffect(() => () => { bumpDay({ seconds: Math.round((Date.now() - started.current) / 1000) }); }, []);

  const i = idx;
  const step = steps[i];

  const q: Question | null = useMemo(() => {
    if (!step || step.kind !== 'q') return null;
    const rec = getState().cards[step.entry.word];
    const type = step.retry ? (Math.random() < 0.5 ? 'choice' : 'listen') : pickType(mode, rec, step.entry, step.isNew);
    // new words: in forced spelling modes use letter tiles
    return makeQuestion(bank, step.entry, type, step.isNew ? undefined : rec);
  }, [step, bank, mode]);

  // move on, skipping quiz steps of words the child said they already knew
  const advance = (skipSet: Set<string>) => {
    setFb(null); setChecking(false);
    let n = idx + 1;
    while (n < steps.length) {
      const st = steps[n];
      if (st.kind === 'q' && !st.retry && skipSet.has(st.entry.word)) n++; else break;
    }
    setIdx(n);
  };
  const next = () => advance(skip);

  const onAnswer = (a: Answer) => {
    if (!step || step.kind !== 'q') return;
    const w = step.entry.word;
    if (!step.retry) {
      const rec = getState().cards[w];
      const grade = gradeOf(a, rec);
      setState(st => ({ ...st, cards: { ...st.cards, [w]: review(rec, grade) } }));
      bumpDay({ total: 1, correct: a.correct ? 1 : 0, reviews: step.isNew ? 0 : 1, newWords: step.isNew ? 1 : 0 });
      tally.current.total++;
      if (a.correct) tally.current.right++;
      if (step.isNew) tally.current.news++; else tally.current.reviews++;
    }
    if (!a.correct) setSteps(st => [...st, { kind: 'q', entry: step.entry, isNew: false, retry: true }]);
    setFb({ correct: a.correct, shown: q?.type === 'cloze' ? q.target : undefined });
  };

  const knewIt = (ok: boolean) => {
    if (!step) return;
    const w = step.entry.word;
    if (ok) {
      setState(st => ({ ...st, cards: { ...st.cards, [w]: review(undefined, Rating.Easy) } }));
      bumpDay({ total: 1, correct: 1, newWords: 1 });
      tally.current.total++; tally.current.right++; tally.current.news++;
      const ns = new Set(skip).add(w);
      setSkip(ns);
      advance(ns);
    } else {
      setChecking(false);
      say(w);
    }
  };

  const progress = steps.length ? Math.min(1, i / steps.length) : 1;

  return (
    <div className="screen session">
      <header className="sbar">
        <button className="iconbtn" onClick={() => (step ? setConfirmExit(true) : onExit())} aria-label="離開"><Icon name="x" /></button>
        <div className="pbar"><div style={{ width: `${progress * 100}%` }} /></div>
        <span className="pcount">{Math.min(i + 1, steps.length)}/{steps.length}</span>
      </header>

      {!step && <Done tally={tally.current} streakDays={streak(s)} onHome={onExit} />}

      {step?.kind === 'learn' && !checking && (
        <div className="learn">
          <div className="badge new"><Icon name="sparkle" size={18} /> 新單字</div>
          <WordCard entry={step.entry} />
          <div className="row2">
            <button className="secondary" onClick={() => setChecking(true)}>我已經會了</button>
            <button className="primary" onClick={next}>下一個 <Icon name="play" size={18} fill /></button>
          </div>
        </div>
      )}

      {step?.kind === 'learn' && checking && (
        <div className="learn">
          <div className="qlabel"><Icon name="headphones" size={20} /> 會的話，拼拼看</div>
          <div className="prompt">
            <button className="bigsay" onClick={() => say(step.entry.word)} aria-label="再聽一次"><Icon name="speaker" size={44} /></button>
            <div className="qzh">{step.entry.zh}</div>
          </div>
          <Speller key={'chk' + step.entry.word} target={step.entry.word} style="keys" onDone={ok => knewIt(ok)} />
        </div>
      )}

      {step?.kind === 'q' && q && !fb && (
        <>
          {step.retry && <div className="badge again"><Icon name="repeat" size={18} /> 再一次</div>}
          <QuestionView key={i + q.entry.word} q={q} onAnswer={onAnswer} />
        </>
      )}

      {step?.kind === 'q' && fb && <Feedback entry={step.entry} correct={fb.correct} shownAnswer={fb.shown} onNext={next} />}

      {confirmExit && (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="sheet">
            <p>要先離開嗎？<br /><small>做過的題目都已經存好了</small></p>
            <div className="row2">
              <button className="secondary" onClick={() => setConfirmExit(false)}>繼續</button>
              <button className="primary" onClick={onExit}>離開</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Done({ tally, streakDays, onHome }: { tally: { right: number; total: number; news: number; reviews: number }; streakDays: number; onHome: () => void }) {
  const pct = tally.total ? Math.round((tally.right / tally.total) * 100) : 100;
  const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : 1;
  return (
    <div className="done">
      <div className="stars">{[1, 2, 3].map(n => <span key={n} className={n <= stars ? 'on' : ''}><Icon name="star" size={56} fill /></span>)}</div>
      <h2>今天完成了！</h2>
      <div className="dstats">
        <div><b>{tally.news}</b><span>新單字</span></div>
        <div><b>{tally.reviews}</b><span>複習</span></div>
        <div><b>{pct}%</b><span>答對</span></div>
        <div className="flame"><b><Icon name="flame" size={26} fill /> {streakDays}</b><span>連續天數</span></div>
      </div>
      <button className="primary big" onClick={onHome}>回首頁</button>
    </div>
  );
}
