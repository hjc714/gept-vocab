import { useEffect, useRef } from 'react';
import { say } from '../speech';
import { useStore } from '../store';
import type { Entry } from '../types';
import { phonetic } from '../utils';
import { Icon } from './Icon';
import { Senses } from './Senses';
import { WordCard } from './WordCard';

/** Shown after each answer. Right → short and quick. Wrong → the word card. */
export function Feedback({ entry, correct, shownAnswer, onNext }: {
  entry: Entry; correct: boolean; shownAnswer?: string; onNext: () => void;
}) {
  const s = useStore();
  const next = useRef(onNext);
  next.current = onNext;
  useEffect(() => {
    say(shownAnswer ?? entry.word);
    if (correct) {
      const id = setTimeout(() => next.current(), 1600);
      return () => clearTimeout(id);
    }
  }, [entry, correct, shownAnswer]);

  if (correct) {
    return (
      <button className="fb ok" onClick={onNext}>
        <span className="mark"><Icon name="check" size={40} /></span>
        <span className="fbw">{shownAnswer ?? entry.word}</span>
        {entry.full?.ipa && <span className="fbp">{phonetic(entry.full.ipa, s.settings.phonetic)}</span>}
        <span className="fbz"><Senses entry={entry} /></span>
      </button>
    );
  }
  return (
    <div className="fb bad">
      <div className="fbtop"><span className="mark"><Icon name="x" size={36} /></span>
        {shownAnswer && shownAnswer.toLowerCase() !== entry.word.toLowerCase() && <span className="fbw">{shownAnswer}</span>}
      </div>
      <WordCard entry={entry} compact />
      <button className="primary" onClick={onNext}>知道了</button>
    </div>
  );
}
