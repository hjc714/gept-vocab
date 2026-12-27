import { useMemo, useState } from 'react';
import { Feedback } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { QuestionView } from '../components/QuestionView';
import type { Bank } from '../data';
import { makeQuestion } from '../quiz';
import { bumpDay, getState } from '../store';
import type { Answer, Entry, QType } from '../types';
import { sample } from '../utils';

const KINDS: { t: QType; icon: string; label: string }[] = [
  { t: 'spellAudio', icon: 'headphones', label: '聽音拼字' },
  { t: 'spellZh', icon: 'pencil', label: '看中拼英' },
  { t: 'choice', icon: 'eye', label: '看英選中' },
  { t: 'listen', icon: 'speaker', label: '聽音選字' },
];

/** Pool for free practice: words already started, else the first words of the curriculum. */
export function practicePool(bank: Bank): Entry[] {
  const learned = Object.keys(getState().cards).map(w => bank.entries.get(w)).filter((e): e is Entry => !!e);
  return learned.length >= 4 ? learned : bank.curriculum.slice(0, 20);
}

/** Free practice: does not change the review schedule. */
export function Practice({ bank, onExit }: { bank: Bank; onExit: () => void }) {
  const [kind, setKind] = useState<QType | null>(null);
  const [words, setWords] = useState<Entry[]>([]);
  const [i, setI] = useState(0);
  const [fb, setFb] = useState<null | boolean>(null);
  const [right, setRight] = useState(0);

  const begin = (t: QType) => { setKind(t); setWords(sample(practicePool(bank).filter(e => t !== 'listen' || !e.custom), 10)); setI(0); setRight(0); setFb(null); };
  const q = useMemo(() => (kind && words[i] ? makeQuestion(bank, words[i], kind) : null), [kind, words, i, bank]);
  const onAnswer = (a: Answer) => { bumpDay({ total: 1, correct: a.correct ? 1 : 0 }); if (a.correct) setRight(r => r + 1); setFb(a.correct); };

  return (
    <div className="screen session">
      <header className="sbar">
        <button className="iconbtn" onClick={kind ? () => setKind(null) : onExit} aria-label="返回"><Icon name="back" /></button>
        {kind && <div className="pbar"><div style={{ width: `${(i / words.length) * 100}%` }} /></div>}
        {kind && <span className="pcount">{Math.min(i + 1, words.length)}/{words.length}</span>}
      </header>

      {!kind && (
        <div className="pick">
          <h2 className="title"><Icon name="target" size={30} /> 自由練習</h2>
          <div className="pickgrid">
            {KINDS.map(k => <button key={k.t} onClick={() => begin(k.t)}><Icon name={k.icon} size={40} /><span>{k.label}</span></button>)}
          </div>
        </div>
      )}

      {kind && q && fb === null && <QuestionView key={i} q={{ ...q, input: q.type === 'spellAudio' || q.type === 'spellZh' ? 'keys' : q.input }} onAnswer={onAnswer} />}
      {kind && q && fb !== null && <Feedback entry={words[i]} correct={fb} onNext={() => { setFb(null); setI(i + 1); }} />}
      {kind && !words[i] && (
        <div className="done">
          <div className="big-score">{right}<small>/{words.length}</small></div>
          <div className="row2">
            <button className="secondary" onClick={() => begin(kind)}><Icon name="repeat" /> 再一次</button>
            <button className="primary" onClick={onExit}>回首頁</button>
          </div>
        </div>
      )}
    </div>
  );
}
