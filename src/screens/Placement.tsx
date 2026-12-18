import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { QuestionView } from '../components/QuestionView';
import type { Bank } from '../data';
import { makeQuestion } from '../quiz';
import { Rating, review } from '../srs';
import { getState, setState } from '../store';
import type { Answer, Entry } from '../types';
import { shuffle } from '../utils';

const ROUND = 20;

/** Quick test: words the child already knows are marked known and skipped. */
export function Placement({ bank, onExit }: { bank: Bank; onExit: () => void }) {
  const order = useMemo<Entry[]>(() => {
    const cards = getState().cards;
    const easy = bank.curriculum.filter(e => e.full?.tier === 1);
    const rest = shuffle(bank.all.filter(e => !easy.includes(e)));
    return [...shuffle(easy), ...rest].filter(e => !cards[e.word]);
  }, [bank]);
  const [pos, setPos] = useState(0);
  const [inRound, setInRound] = useState(0);
  const [known, setKnown] = useState(0);
  const [totalKnown, setTotalKnown] = useState(0);
  const [intro, setIntro] = useState(true);

  const e = order[pos];
  const q = useMemo(() => (e ? makeQuestion(bank, e, 'choice') : null), [e, bank]);

  const onAnswer = (a: Answer) => {
    if (a.correct && e) {
      setState(s => ({ ...s, placementDone: true, cards: { ...s.cards, [e.word]: review(undefined, Rating.Easy) } }));
      setKnown(k => k + 1); setTotalKnown(k => k + 1);
    } else setState(s => ({ ...s, placementDone: true }));
    setPos(p => p + 1); setInRound(r => r + 1);
  };

  const roundOver = inRound >= ROUND || !e;

  return (
    <div className="screen session">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="結束"><Icon name="x" /></button>
        {!intro && !roundOver && <><div className="pbar"><div style={{ width: `${(inRound / ROUND) * 100}%` }} /></div><span className="pcount">{inRound + 1}/{ROUND}</span></>}
      </header>

      {intro && (
        <div className="done">
          <Icon name="target" size={64} />
          <h2>你已經會哪些字？</h2>
          <p className="muted">選出中文意思，不會就按「不會」<br />會的字之後就不用再學</p>
          <button className="primary big" onClick={() => setIntro(false)}>開始</button>
        </div>
      )}

      {!intro && !roundOver && q && <QuestionView key={pos} q={q} onAnswer={onAnswer} />}

      {!intro && roundOver && (
        <div className="done">
          <div className="big-score">{known}<small>/{inRound}</small></div>
          <p className="muted">這一輪會的字　·　總共標記 {totalKnown} 個</p>
          <div className="row2">
            {e && <button className="secondary" onClick={() => { setInRound(0); setKnown(0); }}><Icon name="repeat" /> 再測 {ROUND} 個</button>}
            <button className="primary" onClick={onExit}>完成</button>
          </div>
        </div>
      )}
    </div>
  );
}
