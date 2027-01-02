import { useEffect, useMemo, useRef, useState } from 'react';
import { letters, shuffle } from '../utils';
import { Icon } from './Icon';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/**
 * Spelling input made for the iPad: our own keys, so the system keyboard's
 * autocorrect and word suggestions can never give the answer away.
 * 'tiles' = only the word's letters (+2 extras) to choose from; 'keys' = full keyboard.
 */
export function Speller({ target, style, lead = 0, onDone }: {
  target: string; style: 'tiles' | 'keys'; /** first letters already given, as on school tests */ lead?: number;
  onDone: (correct: boolean, hinted: boolean) => void;
}) {
  const answer = letters(target);
  const tiles = useMemo(() => {
    const extra = 'aeiourstlnmdcbpkgh'.split('').filter(c => !answer.includes(c));
    const pool = answer.split('').concat(answer.length < 10 ? shuffle(extra).slice(0, 2) : []);
    return shuffle(pool);
  }, [answer]);
  const given = Math.min(lead, answer.length - 1);
  const [typed, setTyped] = useState<string[]>(() => answer.slice(0, given).split(''));
  const [used, setUsed] = useState<number[]>(() => {
    const u: number[] = [];
    if (style === 'tiles') for (const ch of answer.slice(0, given)) u.push(tiles.findIndex((c, i) => c === ch && !u.includes(i)));
    return u;
  }); // tile indexes, parallel to typed (tiles mode)
  const [hinted, setHinted] = useState(false);
  const [done, setDone] = useState<null | boolean>(null);

  const finish = (t: string[], h: boolean) => {
    if (t.length === answer.length) {
      const ok = t.join('') === answer;
      setDone(ok);
      setTimeout(() => onDone(ok, h), ok ? 350 : 700);
    }
  };

  const press = (ch: string, tileIdx?: number) => {
    if (done !== null || typed.length >= answer.length) return;
    const t = [...typed, ch];
    setTyped(t);
    if (tileIdx !== undefined) setUsed([...used, tileIdx]);
    finish(t, hinted);
  };
  const back = () => {
    if (done !== null || typed.length <= given) return;
    setTyped(typed.slice(0, -1));
    setUsed(used.slice(0, -1));
  };
  const hint = () => {
    if (done !== null) return;
    let n = 0;
    while (n < typed.length && typed[n] === answer[n]) n++;
    const t = typed.slice(0, n);
    const u = used.slice(0, n);
    const ch = answer[n];
    if (style === 'tiles') {
      const idx = tiles.findIndex((c, i) => c === ch && !u.includes(i));
      u.push(idx);
    }
    t.push(ch);
    setTyped(t); setUsed(u); setHinted(true);
    finish(t, true);
  };

  // physical keyboard (handy when testing on a computer)
  const usedRef = useRef(used);
  usedRef.current = used;
  const ref = useRef({ press, back });
  ref.current = { press, back };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') { ref.current.back(); return; }
      if (/^[a-zA-Z]$/.test(e.key)) {
        const ch = e.key.toLowerCase();
        if (style === 'tiles') {
          const idx = tiles.findIndex((c, i) => c === ch && !usedRef.current.includes(i));
          if (idx >= 0) ref.current.press(ch, idx);
        } else ref.current.press(ch);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [style, tiles]);
  // slots: letters are editable, other characters (space . - ') are shown fixed
  let li = 0;
  const slots = target.split('').map((c, i) => {
    if (!/[A-Za-z]/.test(c)) return <span key={i} className={c === ' ' ? 'slot gap' : 'slot fixed'}>{c === ' ' ? '' : c}</span>;
    const k = li++;
    const v = typed[k];
    const shown = v ? (c === c.toUpperCase() ? v.toUpperCase() : v) : '';
    return <span key={i} className={'slot' + (k < given ? ' given' : '') + (k === typed.length && done === null ? ' cur' : '')}>{shown}</span>;
  });

  return (
    <div className={'speller' + (done === true ? ' ok' : done === false ? ' bad' : '')}>
      <div className="slots">{slots}</div>
      {style === 'tiles' ? (
        <div className="tiles">
          {tiles.map((c, i) => (
            <button key={i} className="key tile" disabled={used.includes(i) || done !== null} onClick={() => press(c, i)}>{c}</button>
          ))}
        </div>
      ) : (
        <div className="keys">
          {ROWS.map(r => (
            <div className="krow" key={r}>
              {r.split('').map(c => <button key={c} className="key" disabled={done !== null} onClick={() => press(c)}>{c}</button>)}
            </div>
          ))}
        </div>
      )}
      <div className="sp-tools">
        <button className="tool" onClick={hint} aria-label="提示一個字母"><Icon name="bulb" /><span>提示</span></button>
        <button className="tool" onClick={() => { if (done === null) { setDone(false); onDone(false, hinted); } }} aria-label="我不會"><Icon name="x" /><span>不會</span></button>
        <button className="tool wide" onClick={back} aria-label="刪除"><Icon name="backspace" /></button>
      </div>
    </div>
  );
}
