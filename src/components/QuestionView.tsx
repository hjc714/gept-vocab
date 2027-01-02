import { useEffect, useRef, useState } from 'react';
import type { Question } from '../quiz';
import { say } from '../speech';
import type { Answer } from '../types';
import { Icon } from './Icon';
import { Senses } from './Senses';
import { Speller } from './Speller';
import { SpeakBtn } from './WordCard';

const LABEL: Record<Question['type'], [string, string]> = {
  choice: ['eye', '選出中文'],
  listen: ['headphones', '聽，選出單字'],
  spellZh: ['pencil', '拼出英文'],
  spellAudio: ['headphones', '聽，拼出單字'],
  cloze: ['book', '填入句子'],
};

export function QuestionView({ q, onAnswer }: { q: Question; onAnswer: (a: Answer) => void }) {
  const t0 = useRef(Date.now());
  const [picked, setPicked] = useState<number | null>(null);
  const e = q.entry;
  const w = e.full;

  useEffect(() => {
    t0.current = Date.now();
    setPicked(null);
    if (q.type === 'listen' || q.type === 'spellAudio' || q.type === 'choice') {
      const id = setTimeout(() => say(e.word), 250);
      return () => clearTimeout(id);
    }
  }, [q, e.word]);

  const answer = (correct: boolean, hinted = false) =>
    onAnswer({ correct, hinted, ms: Date.now() - t0.current, type: q.type });

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    setTimeout(() => answer(i === q.answer), 450);
  };

  const [icon, label] = LABEL[q.type];

  return (
    <div className="question">
      <div className="qlabel"><Icon name={icon} size={20} /> {label}</div>

      {q.type === 'choice' && (
        <div className="prompt">
          {w?.emoji && <div className="pic big" aria-hidden="true">{w.emoji}</div>}
          <div className="qword">{e.word}</div>
          <SpeakBtn text={e.word} />
        </div>
      )}

      {(q.type === 'listen' || q.type === 'spellAudio') && (
        <div className="prompt">
          <button className="bigsay" onClick={() => say(e.word)} aria-label="再聽一次"><Icon name="speaker" size={44} /></button>
          <button className="slowsay" onClick={() => say(e.word, { slow: true })} aria-label="慢速再聽"><Icon name="turtle" size={26} /></button>
          {q.sameSound && <div className="qzh"><Senses entry={e} /></div>}
        </div>
      )}

      {q.type === 'spellZh' && (
        <div className="prompt">
          {w?.emoji && <div className="pic big" aria-hidden="true">{w.emoji}</div>}
          <div className="qzh"><Senses entry={e} /></div>
        </div>
      )}

      {q.type === 'cloze' && q.cloze && (
        <div className="prompt col">
          <div className="qsent">{q.cloze.before}<span className="blank">{'＿'.repeat(Math.max(3, Math.min(8, (q.target ?? '').length)))}</span>{q.cloze.after}</div>
          <div className="qsz">{q.cloze.zh}</div>
          <div className="qhint"><Senses entry={e} /></div>
        </div>
      )}

      {q.options && (
        <div className="opts">
          {q.options.map((o, i) => (
            <button key={i}
              className={'opt' + (picked === null ? '' : i === q.answer ? ' right' : i === picked ? ' wrong' : ' dim')}
              onClick={() => choose(i)}>{o}</button>
          ))}
          <button className="opt idk" onClick={() => { if (picked === null) { setPicked(-1); answer(false); } }}>不會</button>
        </div>
      )}

      {q.target && (q.type === 'spellZh' || q.type === 'spellAudio' || q.type === 'cloze') && (
        <Speller key={e.word + q.type} target={q.target} style={q.input ?? 'keys'} lead={q.lead} onDone={(ok, h) => answer(ok, h)} />
      )}
    </div>
  );
}
