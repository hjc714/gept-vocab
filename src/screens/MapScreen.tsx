import { useState } from 'react';
import { Icon } from '../components/Icon';
import type { Bank } from '../data';
import { say } from '../speech';
import { level } from '../srs';
import { useStore } from '../store';

const NAMES = ['還沒學', '學習中', '熟悉', '精熟'];

/** Every word of the list as one square; squares light up as words are learned. */
export function MapScreen({ bank, onExit }: { bank: Bank; onExit: () => void }) {
  const s = useStore();
  const [sel, setSel] = useState<number | null>(null);
  const lv = bank.all.map(e => level(s.cards[e.word]));
  const counts = [0, 1, 2, 3].map(n => lv.filter(l => l === n).length);
  const e = sel !== null ? bank.all[sel] : null;

  return (
    <div className="screen mapscr">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="返回"><Icon name="back" /></button>
        <h2 className="title"><Icon name="map" /> 單字地圖</h2>
      </header>
      <div className="legend">
        {NAMES.map((n, i) => <span key={n}><i className={'sq l' + i} />{n} <b>{counts[i]}</b></span>)}
      </div>
      <div className="selected">
        {e ? <><b>{e.word}</b><span>{e.zh}</span><em>{NAMES[lv[sel!]]}</em><button className="say sm" onClick={() => say(e.word)} aria-label="念出來"><Icon name="speaker" size={18} /></button></>
          : <span className="muted">點一個方格看看是哪個字</span>}
      </div>
      <div className="grid-map" onClick={ev => { const t = (ev.target as HTMLElement).dataset.i; if (t) setSel(Number(t)); }}>
        {lv.map((l, i) => <i key={i} data-i={i} className={'sq l' + l + (sel === i ? ' sel' : '')} />)}
      </div>
    </div>
  );
}
