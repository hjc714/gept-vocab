import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Senses } from '../components/Senses';
import type { Bank } from '../data';
import { say } from '../speech';
import { bumpDay } from '../store';
import type { Entry } from '../types';
import { sample } from '../utils';
import { practicePool } from './Practice';

/** Apple Pencil practice on four-line paper: hear it, write it, then check. */
export function Handwrite({ bank, onExit }: { bank: Bank; onExit: () => void }) {
  const [words] = useState<Entry[]>(() => sample(practicePool(bank), 10));
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [right, setRight] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const e = words[i];

  const setup = () => {
    const c = cv.current; if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = r.width * dpr; c.height = r.height * dpr;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = getComputedStyle(c).color;
  };
  useEffect(() => { setup(); if (e) setTimeout(() => say(e.word), 300); setShown(false); }, [i]); // eslint-disable-line

  const pt = (ev: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top] as const; };
  const down = (ev: React.PointerEvent) => {
    try { cv.current!.setPointerCapture(ev.pointerId); } catch { /* not capturable */ }
    drawing.current = true;
    const g = cv.current!.getContext('2d')!;
    const [x, y] = pt(ev); g.beginPath(); g.moveTo(x, y);
  };
  const move = (ev: React.PointerEvent) => {
    if (!drawing.current) return;
    const g = cv.current!.getContext('2d')!;
    const co = (ev.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [];
    const evs = co.length ? co : [ev.nativeEvent as PointerEvent];
    for (const p of evs) {
      const r = cv.current!.getBoundingClientRect();
      g.lineWidth = ev.pointerType === 'pen' ? 2 + (p.pressure || 0.5) * 4 : 4;
      g.lineTo(p.clientX - r.left, p.clientY - r.top); g.stroke(); g.beginPath(); g.moveTo(p.clientX - r.left, p.clientY - r.top);
    }
  };
  const up = () => { drawing.current = false; };
  const clear = () => { const c = cv.current; if (c) c.getContext('2d')!.clearRect(0, 0, c.width, c.height); };
  const judge = (ok: boolean) => { bumpDay({ total: 1, correct: ok ? 1 : 0 }); if (ok) setRight(r => r + 1); clear(); setI(i + 1); };

  return (
    <div className="screen session">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="返回"><Icon name="back" /></button>
        {e && <><div className="pbar"><div style={{ width: `${(i / words.length) * 100}%` }} /></div><span className="pcount">{i + 1}/{words.length}</span></>}
      </header>

      {e ? (
        <div className="hand">
          <div className="prompt">
            <button className="bigsay" onClick={() => say(e.word)} aria-label="再聽一次"><Icon name="speaker" size={40} /></button>
            {e.full?.emoji && <div className="pic big" aria-hidden="true">{e.full.emoji}</div>}
            <div className="qzh"><Senses entry={e} /></div>
          </div>
          <div className={'answer' + (shown ? ' on' : '')}>{shown ? e.word : '　'}</div>
          <div className="paper">
            <canvas ref={cv} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} />
          </div>
          {!shown ? (
            <div className="row2">
              <button className="secondary" onClick={clear}><Icon name="eraser" /> 擦掉</button>
              <button className="primary" onClick={() => setShown(true)}><Icon name="eye" /> 看答案</button>
            </div>
          ) : (
            <div className="row2">
              <button className="no" onClick={() => judge(false)}><Icon name="x" /> 寫錯了</button>
              <button className="yes" onClick={() => judge(true)}><Icon name="check" /> 寫對了</button>
            </div>
          )}
        </div>
      ) : (
        <div className="done">
          <div className="big-score">{right}<small>/{words.length}</small></div>
          <button className="primary big" onClick={onExit}>回首頁</button>
        </div>
      )}
    </div>
  );
}
