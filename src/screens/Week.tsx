import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { SpeakBtn } from '../components/WordCard';
import { say } from '../speech';
import { Rating, review } from '../srs';
import { bumpDay, setState, useStore } from '../store';
import { dayKey, daysBetween, shuffle } from '../utils';
import { dateLabel, mark, marksOf, sayOf, sortWeeks, todayItems, type Week, type WeekItem } from '../weeks';

type Step = { kind: 'learn' | 'q'; it: WeekItem; retry?: boolean };

function Answer({ it }: { it: WeekItem }) {
  const s = useStore();
  const ph = s.settings.phonetic === 'kk' ? it.kk && `[${it.kk}]` : it.ipa && `/${it.ipa.replace(/\./g, '')}/`;
  return (
    <article className="card">
      <div className="head big">
        <div className="pic" aria-hidden="true">{it.e}</div>
        <div className="hw"><h2 className="word">{it.en}</h2>{ph && <div className="ph">{ph}</div>}</div>
        <SpeakBtn text={sayOf(it)} />
      </div>
      <p className="zh">{it.zh}</p>
      {it.note && <div className="warn">{it.note}</div>}
      <ol className="sents"><li>
        <div className="en">{it.s[0]}</div>
        <SpeakBtn text={it.s[0]} small label="念例句" />
        <div className="sz">{it.s[1]}</div>
      </li></ol>
    </article>
  );
}

/** See the English, say it, then check the sound and meaning — the way the class tests it. */
function Run({ week, items, learn, onExit }: { week: Week; items: WeekItem[]; learn: boolean; onExit: () => void }) {
  const s = useStore();
  const [steps, setSteps] = useState<Step[]>(() => {
    const marks = marksOf(s, week.id);
    const old = learn ? items.filter(it => marks[it.en]) : items;
    const news = learn ? items.filter(it => !marks[it.en]) : [];
    const out: Step[] = shuffle(old).map(it => ({ kind: 'q', it }));
    for (let i = 0; i < news.length; i += 5) {
      const five = news.slice(i, i + 5);
      out.push(...five.map(it => ({ kind: 'learn' as const, it })), ...shuffle(five).map(it => ({ kind: 'q' as const, it })));
    }
    return out;
  });
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [missed, setMissed] = useState<WeekItem[]>([]);
  const started = useRef(Date.now());
  const step = steps[i];

  useEffect(() => () => { bumpDay({ seconds: Math.round((Date.now() - started.current) / 1000) }); }, []);
  useEffect(() => { if (step?.kind === 'learn') say(sayOf(step.it)); }, [step]);
  useEffect(() => { window.scrollTo(0, 0); }, [i]);

  const next = () => { setOpen(false); setI(i + 1); };
  const grade = (ok: boolean) => {
    if (!step.retry) {
      const it = step.it, word = sayOf(it), today = dayKey();
      const old = marksOf(s, week.id)[it.en];
      setState(st => ({
        ...st,
        weeks: { ...st.weeks, [week.id]: { ...st.weeks?.[week.id], [it.en]: mark(old, ok) } },
        // long-term schedule: one rating a day
        cards: old?.last === today ? st.cards : { ...st.cards, [word]: review(st.cards[word], ok ? Rating.Good : Rating.Again) },
      }));
      bumpDay({ total: 1, correct: ok ? 1 : 0, newWords: old ? 0 : 1, reviews: old ? 1 : 0 });
      if (!ok) setMissed(m => [...m, it]);
    }
    if (!ok) setSteps(st => [...st, { kind: 'q', it: step.it, retry: true }]);
    next();
  };

  const asked = steps.filter(x => x.kind === 'q' && !x.retry).length;
  return (
    <div className="screen session">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="離開"><Icon name="x" /></button>
        <div className="pbar"><div style={{ width: `${(Math.min(i, steps.length) / steps.length) * 100}%` }} /></div>
        <span className="pcount">{Math.min(i + 1, steps.length)}/{steps.length}</span>
      </header>

      {step?.kind === 'learn' && (
        <div className="learn">
          <div className="badge new"><Icon name="sparkle" size={18} /> 新單字</div>
          <Answer it={step.it} />
          <div className="row2"><button className="primary" onClick={next}>下一個 <Icon name="play" size={18} fill /></button></div>
        </div>
      )}

      {step?.kind === 'q' && !open && (
        <div className="question">
          {step.retry && <div><div className="badge again"><Icon name="repeat" size={18} /> 再一次</div></div>}
          <div className="qlabel"><Icon name="eye" size={20} /> 唸出來，說中文</div>
          <div className="prompt"><div className="qword">{step.it.en}</div></div>
          <button className="primary big" onClick={() => { setOpen(true); say(sayOf(step.it)); }}><Icon name="speaker" size={26} /> 對答案</button>
        </div>
      )}
      {step?.kind === 'q' && open && (
        <div className="learn">
          <Answer it={step.it} />
          <div className="row2">
            <button className="no" onClick={() => grade(false)}><Icon name="x" /> 不會</button>
            <button className="yes" onClick={() => grade(true)}><Icon name="check" /> 都對</button>
          </div>
        </div>
      )}

      {!step && (
        <div className="done">
          <div className="big-score">{asked - missed.length}<small>/{asked}</small></div>
          {missed.length > 0 && <WordRows items={missed} />}
          <button className="primary big" onClick={onExit}>完成</button>
        </div>
      )}
    </div>
  );
}

function WordRows({ items, week }: { items: WeekItem[]; week?: Week }) {
  const s = useStore();
  const marks = week ? marksOf(s, week.id) : {};
  return (
    <ol className="wrows">
      {items.map((it, i) => (
        <li key={it.en}>
          {week && <span className="wn">{it.n ?? i + 1}</span>}
          {week && <i className={'sq' + (marks[it.en] ? (marks[it.en].ok ? ' good' : ' bad') : '')} />}
          <b>{it.en}</b><span className="wz">{it.zh}</span>
          <SpeakBtn text={sayOf(it)} small />
        </li>
      ))}
    </ol>
  );
}

export function WeekScreen({ weeks, onExit }: { weeks: Week[]; onExit: () => void }) {
  const s = useStore();
  const today = dayKey();
  const sorted = sortWeeks(weeks, today);
  const [id, setId] = useState(sorted[0]?.id ?? '');
  const [run, setRun] = useState<null | { items: WeekItem[]; learn: boolean }>(null);
  const week = sorted.find(w => w.id === id) ?? sorted[0];

  if (!week) return null;
  if (run) return <Run week={week} items={run.items} learn={run.learn} onExit={() => { setRun(null); window.scrollTo(0, 0); }} />;

  const marks = marksOf(s, week.id);
  const queue = todayItems(week, marks, today);
  const good = week.items.filter(it => marks[it.en]?.ok).length;
  const weak = week.items.filter(it => marks[it.en] && !marks[it.en].ok);
  const left = daysBetween(today, week.test);

  return (
    <div className="screen weekscr">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="返回"><Icon name="back" /></button>
        <h2 className="title"><Icon name="book" /> 本週單字</h2>
      </header>

      <div className="wtabs" role="radiogroup" aria-label="考試日期">
        {sorted.map(w => (
          <button key={w.id} role="radio" aria-checked={w.id === week.id} className={w.id === week.id ? 'on' : ''} onClick={() => setId(w.id)}>
            <b>{dateLabel(w.test)}</b><span>{w.title}{w.note ? `・${w.note}` : ''}</span>
          </button>
        ))}
      </div>

      <section className="pcard wcard">
        <div className="wtop">
          <span>{left > 0 ? <>還有 <b>{left}</b> 天</> : left === 0 ? <b>今天考試</b> : '已考完'}</span>
          <span><b>{good}</b> / {week.items.length}</span>
        </div>
        <div className="pbar thick"><div style={{ width: `${(good / week.items.length) * 100}%` }} /></div>
        {queue.length > 0 && (
          <button className="primary big start" onClick={() => setRun({ items: queue, learn: true })}>
            <Icon name="play" size={28} fill /> 今天的 {queue.length} 個
          </button>
        )}
        {queue.length === 0 && left >= 0 && <div className="alldone"><Icon name="check" size={32} /> 今天的完成了！</div>}
        <div className="row2">
          {weak.length > 0 && <button className="secondary" onClick={() => setRun({ items: weak, learn: false })}><Icon name="repeat" /> 不會的 {weak.length} 個</button>}
          <button className="secondary" onClick={() => setRun({ items: week.items, learn: false })}><Icon name="target" /> 全部考一輪</button>
        </div>
      </section>

      <WordRows items={week.items} week={week} />
    </div>
  );
}
