import { useState } from 'react';
import { Icon } from '../components/Icon';
import type { Bank } from '../data';
import { estimateMinutes, planToday, unlearned } from '../session';
import { level } from '../srs';
import { setState, streak, updateSettings, useStore } from '../store';
import type { Entry, Mode, Resume } from '../types';
import { clearResume, getResume, pausedWeek } from '../resume';
import { SESSION_KEY } from './Session';
import { dayKey } from '../utils';
import { dateLabel, isOpen, marksOf, sortWeeks, todayItems, type Week } from '../weeks';

const MODES: { id: Mode; icon: string; label: string }[] = [
  { id: 'auto', icon: 'sparkle', label: '自動' },
  { id: 'listenSpell', icon: 'headphones', label: '聽音拼字' },
  { id: 'zhSpell', icon: 'pencil', label: '看中拼英' },
  { id: 'enChoice', icon: 'eye', label: '看英選中' },
];

export type Go = (to: 'practice' | 'handwrite' | 'map' | 'parent' | 'placement' | 'search' | 'week') => void;

export function Home({ bank, weeks, go, start }: { bank: Bank; weeks: Week[]; go: Go; start: (reviews: Entry[], news: Entry[], resume?: Resume) => void }) {
  const s = useStore();
  const left = unlearned(s, bank).length;
  const [n, setN] = useState(Math.min(s.settings.newPerDay, left));
  const count = Math.min(n, left);
  const plan = planToday(s, bank, count);
  const mins = estimateMinutes(plan.reviews.length, plan.news.length);
  const learned = bank.all.filter(e => s.cards[e.word]).length;
  const mastered = bank.all.filter(e => level(s.cards[e.word]) === 3).length;
  const total = bank.all.length;
  const days = streak(s);
  const today = s.days[dayKey()];
  const coming = sortWeeks(weeks).filter(w => isOpen(w));
  const weekToday = coming.reduce((n, w) => n + todayItems(w, marksOf(s, w.id)).length, 0);
  const paused = getResume(s, SESSION_KEY, true);
  const nothing = plan.reviews.length === 0 && plan.news.length === 0;

  return (
    <div className="screen home">
      <header className="hbar">
        <div className={'streak' + (days ? ' on' : '')}><Icon name="flame" size={26} fill /> <b>{days}</b><span>天</span></div>
        <button className="iconbtn light" onClick={() => go('parent')} aria-label="家長"><Icon name="gear" /></button>
      </header>

      {!s.placementDone && learned === 0 && (
        <div className="banner">
          <Icon name="target" size={32} />
          <div><b>先測一下</b><span>會的字直接跳過</span></div>
          <button className="primary" onClick={() => go('placement')}>測驗</button>
          <button className="link" onClick={() => setState(st => ({ ...st, placementDone: true }))}>略過</button>
        </div>
      )}

      <section className="today">
        <div className="tnums">
          <div className="tnum">
            <Icon name="repeat" size={28} />
            <b>{plan.reviews.length}</b>
            <span>複習{plan.dueTotal > plan.reviews.length ? `（+${plan.dueTotal - plan.reviews.length} 明天）` : ''}</span>
          </div>
          <div className="tnum">
            <Icon name="sparkle" size={28} />
            <div className="stepper">
              <button onClick={() => setN(Math.max(0, count - 1))} aria-label="少一個" disabled={count <= 0}><Icon name="minus" /></button>
              <b>{count}</b>
              <button onClick={() => setN(Math.min(left, count + 1))} aria-label="多一個" disabled={count >= left}><Icon name="plus" /></button>
            </div>
            <span>新單字</span>
          </div>
        </div>

        <div className="modes" role="radiogroup" aria-label="練習方式">
          {MODES.map(m => (
            <button key={m.id} role="radio" aria-checked={s.settings.mode === m.id}
              className={'mode' + (s.settings.mode === m.id ? ' on' : '')}
              onClick={() => updateSettings({ mode: m.id })}>
              <Icon name={m.icon} size={26} /><span>{m.label}</span>
            </button>
          ))}
        </div>

        {paused ? (
          <>
            <button className="primary big start" onClick={() => start([], [], paused)}>
              <Icon name="play" size={28} fill /> 繼續 <small>{paused.i + 1}/{paused.n}</small>
            </button>
            <button className="link again" onClick={() => clearResume(SESSION_KEY)}>不繼續，重新排</button>
          </>
        ) : nothing ? (
          <div className="alldone"><Icon name="check" size={36} /> {today?.total ? '今天的任務完成了！' : '目前沒有要複習的字'}</div>
        ) : (
          <button className="primary big start" onClick={() => start(plan.reviews, plan.news)}>
            <Icon name="play" size={28} fill /> 開始 <small>約 {mins} 分鐘</small>
          </button>
        )}
        {count > 15 && <p className="tip">新字太多，之後每天的複習也會變多喔</p>}
      </section>

      {weeks.length > 0 && (
        <button className="weekrow" onClick={() => go('week')}>
          <Icon name="book" size={34} />
          <span><b>本週單字</b>{coming[0] && <small>{coming[0].test ? `${dateLabel(coming[0].test)}考試` : '考試日期未定'}</small>}</span>
          {coming.length > 0 && <em>{pausedWeek(s) ? '繼續' : weekToday > 0 ? `今天 ${weekToday} 個` : <Icon name="check" size={28} />}</em>}
        </button>
      )}

      <nav className="tiles3">
        <button onClick={() => go('practice')}><Icon name="target" size={34} /><span>自由練習</span></button>
        <button onClick={() => go('handwrite')}><Icon name="pencil" size={34} /><span>手寫練習</span></button>
        <button onClick={() => go('map')}><Icon name="map" size={34} /><span>單字地圖</span></button>
        <button onClick={() => go('search')}><Icon name="search" size={34} /><span>查單字</span></button>
      </nav>

      <footer className="prog">
        <div className="pbar thick"><div style={{ width: `${(learned / total) * 100}%` }} /><div className="m" style={{ width: `${(mastered / total) * 100}%` }} /></div>
        <div className="plabel"><b>{learned}</b> / {total}</div>
      </footer>
    </div>
  );
}
