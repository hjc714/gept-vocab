import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { SpeakBtn, WordCard } from '../components/WordCard';
import { briefText } from '../senses';
import type { Bank } from '../data';
import { level } from '../srs';
import { useStore } from '../store';
import type { Entry } from '../types';

const MAX = 40;

/** English: prefix matches first, then other matches. Chinese: substring of the meaning. */
function find(bank: Bank, q: string): Entry[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  if (/[㐀-鿿]/.test(t)) {
    return bank.all.filter(e => (e.zhFull ?? e.zh).includes(t) || (e.full?.zh ?? '').includes(t)).slice(0, MAX);
  }
  const pre: Entry[] = [], mid: Entry[] = [];
  for (const e of bank.all) {
    const w = e.word.toLowerCase();
    if (w.startsWith(t)) pre.push(e);
    else if (w.includes(t)) mid.push(e);
  }
  pre.sort((a, b) => a.word.length - b.word.length || a.word.localeCompare(b.word));
  return [...pre, ...mid].slice(0, MAX);
}

const DOTS = ['', '🌱', '🌿', '🌳'];

export function Search({ bank, onExit, learn }: {
  bank: Bank; onExit: () => void; learn: (e: Entry, known: boolean) => void;
}) {
  const s = useStore();
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<Entry | null>(null);
  const hits = useMemo(() => find(bank, q), [bank, q]);

  if (pick) {
    const known = !!s.cards[pick.word];
    return (
      <div className="screen search">
        <header className="sbar">
          <button className="iconbtn" onClick={() => setPick(null)} aria-label="返回"><Icon name="back" /></button>
          <h2 className="title"><Icon name="search" /> {pick.word}</h2>
        </header>
        <WordCard entry={pick} />
        {pick.full && (
          <button className="primary big start" onClick={() => learn(pick, known)}>
            <Icon name={known ? 'repeat' : 'plus'} size={26} /> {known ? '再練一次' : '學這個字'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="screen search">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="返回"><Icon name="back" /></button>
        <input className="sbox" type="search" autoFocus value={q} onChange={e => setQ(e.target.value)}
          placeholder="英文或中文" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
      </header>
      {q.trim() && hits.length === 0 && <p className="tip">字表裡找不到這個字</p>}
      <ul className="hits">
        {hits.map(e => (
          <li key={e.word}>
            <button onClick={() => setPick(e)}>
              <span className="em">{e.full?.emoji ?? '🔤'}</span>
              <b>{e.word}</b>
              <span className="z">{briefText(e, '　')}</span>
              <span className="lv">{DOTS[s.cards[e.word] ? Math.max(1, level(s.cards[e.word])) : 0]}</span>
            </button>
            <SpeakBtn text={e.word} small />
          </li>
        ))}
      </ul>
    </div>
  );
}
