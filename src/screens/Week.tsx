import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Speller } from '../components/Speller';
import { SpeakBtn } from '../components/WordCard';
import { say } from '../speech';
import { clearResume, getResume, pausedWeek, saveResume } from '../resume';
import { Rating, review } from '../srs';
import { bumpDay, getState, setState, useStore } from '../store';
import { dayKey, daysBetween, phonetic, shuffle } from '../utils';
import { dateLabel, mark, markSpell, marksOf, sayOf, sortWeeks, spellItems, todayItems, type Week, type WeekItem } from '../weeks';

type Step = { kind: 'learn' | 'q'; it: WeekItem; retry?: boolean };

/** An unfinished practice, saved by the English on the sheet. */
interface Saved { steps: [kind: 'learn' | 'q', en: string, retry: boolean][]; missed: string[]; pool?: string[]; done?: string[] }
interface Old { i: number; steps: Step[]; missed: WeekItem[]; pool: WeekItem[]; done: string[] }

const pack = (steps: Step[], missed: WeekItem[], more?: Partial<Saved>): Saved =>
  ({ steps: steps.map(x => [x.kind, x.it.en, !!x.retry]), missed: missed.map(x => x.en), ...more });

/** undefined when the list has changed since and a word is gone. */
function unpack(week: Week, i: number, d: Saved): Old | undefined {
  const by = new Map(week.items.map(it => [it.en, it]));
  if (![...d.steps.map(x => x[1]), ...d.missed, ...(d.pool ?? [])].every(en => by.has(en))) return undefined;
  const get = (en: string) => by.get(en)!;
  return { i, steps: d.steps.map(([kind, en, retry]) => ({ kind, it: get(en), retry })), missed: d.missed.map(get), pool: (d.pool ?? []).map(get), done: d.done ?? [] };
}

/** Keep the place while practising; forget it once finished. */
function useKeep(key: string | undefined, at: number, steps: Step[], missed: WeekItem[], more?: Partial<Saved>) {
  const extra = JSON.stringify(more);
  useEffect(() => {
    if (!key) return;
    if (at >= steps.length) clearResume(key);
    else if (at > 0) saveResume(key, at, steps.length, pack(steps, missed, extra ? JSON.parse(extra) : undefined));
  }, [key, at, steps, missed, extra]);
}

function Answer({ it }: { it: WeekItem }) {
  const s = useStore();
  const ph = it.ipa && phonetic(it.ipa, s.settings.phonetic);
  return (
    <article className="card">
      <div className="head big">
        <div className="pic" aria-hidden="true">{it.e}</div>
        <div className="hw"><h2 className="word">{it.en}</h2>{ph && <div className="ph">{ph}</div>}{it.sy && <div className="syl">{it.sy}</div>}</div>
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

/** Save the first try of a word: class list progress, long-term schedule, daily stats. */
function record(week: Week, it: WeekItem, ok: boolean) {
  const word = sayOf(it), today = dayKey();
  const old = marksOf(getState(), week.id)[it.en];
  setState(st => ({
    ...st,
    weeks: { ...st.weeks, [week.id]: { ...st.weeks?.[week.id], [it.en]: mark(old, ok, today) } },
    // long-term schedule: one rating a day
    cards: old?.last === today ? st.cards : { ...st.cards, [word]: review(st.cards[word], ok ? Rating.Good : Rating.Again) },
  }));
  bumpDay({ total: 1, correct: ok ? 1 : 0, newWords: old ? 0 : 1, reviews: old ? 1 : 0 });
}

/** See the English, say it, then check the sound and meaning — the way the class tests it. */
function Run({ week, items, learn, old: past, keep, onMatch, onExit }: { week: Week; items: WeekItem[]; learn: boolean; old?: Old; keep?: string; onMatch: () => void; onExit: () => void }) {
  const s = useStore();
  const [steps, setSteps] = useState<Step[]>(() => {
    if (past) return past.steps;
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
  const [i, setI] = useState(past?.i ?? 0);
  const [open, setOpen] = useState(false);
  const [missed, setMissed] = useState<WeekItem[]>(past?.missed ?? []);
  useKeep(keep, i, steps, missed);
  const started = useRef(Date.now());
  const step = steps[i];

  useEffect(() => () => { bumpDay({ seconds: Math.round((Date.now() - started.current) / 1000) }); }, []);
  useEffect(() => { if (step?.kind === 'learn') say(sayOf(step.it)); }, [step]);
  useEffect(() => { window.scrollTo(0, 0); }, [i]);

  const next = () => { setOpen(false); setI(i + 1); };
  const grade = (ok: boolean) => {
    if (!step.retry) {
      record(week, step.it, ok);
      if (!ok) setMissed(m => [...m, step.it]);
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
          <div className="row2">
            <button className="secondary" onClick={onExit}>完成</button>
            <button className="primary" onClick={onMatch}><Icon name="target" /> 接著配中文</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The written part of the class test: for each Chinese meaning, find the English among all the words. */
function Match({ week, items, old, keep, onSpell, onExit }: { week: Week; items: WeekItem[]; old?: Old; keep?: string; onSpell?: () => void; onExit: () => void }) {
  const [pool] = useState(() => old?.pool ?? shuffle(items));
  const [asks, setAsks] = useState<Step[]>(() => old?.steps ?? shuffle(items).map(it => ({ kind: 'q', it })));
  const [i, setI] = useState(old?.i ?? 0);
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(() => new Set(old?.done));
  const [missed, setMissed] = useState<WeekItem[]>(old?.missed ?? []);
  const started = useRef(Date.now());
  useEffect(() => () => { bumpDay({ seconds: Math.round((Date.now() - started.current) / 1000) }); }, []);

  const ask = asks[i];
  // an answered question is already saved, so carry on after it
  useKeep(keep, picked === null ? i : i + 1, asks, missed, { pool: pool.map(p => p.en), done: [...done, ...(ask && picked === ask.it.en ? [picked] : [])] });
  const next = () => { setPicked(null); setI(n => n + 1); };
  const choose = (en: string) => {
    if (picked !== null) return;
    const { it, retry } = ask;
    const ok = en === it.en;
    setPicked(en);
    say(sayOf(it));
    if (!retry) { record(week, it, ok); if (!ok) setMissed(m => [...m, it]); }
    if (!ok) { setAsks(a => [...a, { kind: 'q', it, retry: true }]); return; }
    setTimeout(() => { setDone(d => new Set(d).add(it.en)); next(); }, 700);
  };

  return (
    <div className="screen session">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="離開"><Icon name="x" /></button>
        <div className="pbar"><div style={{ width: `${(done.size / items.length) * 100}%` }} /></div>
        <span className="pcount">{done.size}/{items.length}</span>
      </header>
      {ask ? (
        <>
          <div className="mask">
            {ask.retry && <Icon name="repeat" size={22} />}
            <span className="qzh">{ask.it.zh}{picked !== null && <b>{ask.it.en}</b>}</span>
            {picked === null
              ? <button className="secondary" onClick={() => choose('')}>不會</button>
              : picked !== ask.it.en && <button className="primary" onClick={next}>知道了</button>}
          </div>
          <div className="mpool">
            {pool.map(p => {
              const st = picked === null ? '' : p.en === ask.it.en ? ' right' : p.en === picked ? ' wrong' : '';
              return <button key={p.en} className={'mopt' + (done.has(p.en) ? ' used' : '') + st} disabled={done.has(p.en)} onClick={() => choose(p.en)}>{p.en}</button>;
            })}
          </div>
        </>
      ) : (
        <div className="done">
          <div className="big-score">{items.length - missed.length}<small>/{items.length}</small></div>
          {missed.length > 0 && <WordRows items={missed} />}
          <div className="row2">
            <button className={onSpell ? 'secondary' : 'primary'} onClick={onExit}>完成</button>
            {onSpell && <button className="primary" onClick={onSpell}><Icon name="pencil" /> 接著拼字</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Spelling: letter tiles the first time, the full keyboard once that has worked on an earlier day. */
function Spell({ week, items, old, keep, onExit }: { week: Week; items: WeekItem[]; old?: Old; keep?: string; onExit: () => void }) {
  const [asks, setAsks] = useState<Step[]>(() => old?.steps ?? items.map(it => ({ kind: 'q', it })));
  const [level] = useState(() => { const m = marksOf(getState(), week.id); return new Map(items.map(it => [it.en, m[it.en]?.sp ?? 0])); });
  const [i, setI] = useState(old?.i ?? 0);
  const [wrong, setWrong] = useState(false);
  const [missed, setMissed] = useState<WeekItem[]>(old?.missed ?? []);
  useKeep(keep, wrong ? i + 1 : i, asks, missed);
  const started = useRef(Date.now());
  const ask = asks[i];
  useEffect(() => () => { bumpDay({ seconds: Math.round((Date.now() - started.current) / 1000) }); }, []);
  useEffect(() => { if (ask) say(sayOf(ask.it)); window.scrollTo(0, 0); }, [ask]);

  const next = () => { setWrong(false); setI(n => n + 1); };
  const answer = (ok: boolean, hinted: boolean) => {
    const { it, retry } = ask;
    if (!retry) {
      setState(st => {
        const w = st.weeks?.[week.id] ?? {};
        return w[it.en] ? { ...st, weeks: { ...st.weeks, [week.id]: { ...w, [it.en]: markSpell(w[it.en], ok, hinted) } } } : st;
      });
      bumpDay({ total: 1, correct: ok ? 1 : 0 });
      if (!ok) setMissed(m => [...m, it]);
    }
    if (ok) { next(); return; }
    setAsks(a => [...a, { kind: 'q', it, retry: true }]);
    setWrong(true);
    say(sayOf(it));
  };

  return (
    <div className="screen session">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="離開"><Icon name="x" /></button>
        <div className="pbar"><div style={{ width: `${(Math.min(i, asks.length) / asks.length) * 100}%` }} /></div>
        <span className="pcount">{Math.min(i + 1, asks.length)}/{asks.length}</span>
      </header>
      {ask && !wrong && (
        <div className="question">
          {ask.retry && <div><div className="badge again"><Icon name="repeat" size={18} /> 再一次</div></div>}
          <div className="prompt">
            <div className="pic" aria-hidden="true">{ask.it.e}</div>
            <div className="qzh">{ask.it.zh}</div>
            <SpeakBtn text={sayOf(ask.it)} />
          </div>
          <Speller key={i} target={sayOf(ask.it)} style={ask.retry || !level.get(ask.it.en) ? 'tiles' : 'keys'} onDone={answer} />
        </div>
      )}
      {ask && wrong && (
        <div className="learn">
          <Answer it={ask.it} />
          <div className="row2"><button className="primary" onClick={next}>知道了</button></div>
        </div>
      )}
      {!ask && (
        <div className="done">
          <div className="big-score">{items.length - missed.length}<small>/{items.length}</small></div>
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
          <b>{it.en}{marks[it.en]?.sp === 2 && <span className="wp" role="img" aria-label="會拼"><Icon name="pencil" size={16} /></span>}</b><span className="wz">{it.zh}</span>
          <SpeakBtn text={sayOf(it)} small />
        </li>
      ))}
    </ol>
  );
}

type Kind = 'learn' | 'say' | 'match' | 'spell';
/** What can be left unfinished: the day's words, their matching, spelling, and the two full runs. */
type Slot = 'learn' | 'today' | 'spell' | 'say' | 'match';
const SLOT_KIND: Record<Slot, Kind> = { learn: 'learn', today: 'match', spell: 'spell', say: 'say', match: 'match' };

export function WeekScreen({ weeks, onExit }: { weeks: Week[]; onExit: () => void }) {
  const s = useStore();
  const today = dayKey();
  const sorted = sortWeeks(weeks, today);
  const [id, setId] = useState(() => pausedWeek(s) ?? sorted[0]?.id ?? '');
  const [run, setRun] = useState<null | { items: WeekItem[]; kind: Kind; old?: Old; keep?: string }>(null);
  const [ask, setAsk] = useState<null | 'say' | 'match'>(null);
  const week = sorted.find(w => w.id === id) ?? sorted[0];

  if (!week) return null;
  const leave = () => { setRun(null); window.scrollTo(0, 0); };
  const key = (slot: Slot) => `week:${week.id}:${slot}`;
  /** the day's work changes tomorrow; the two full runs can be finished any day */
  const paused = (slot: Slot) => getResume(s, key(slot), slot !== 'say' && slot !== 'match');
  const fresh = (slot: Slot, items: WeekItem[]) => { clearResume(key(slot)); setAsk(null); setRun({ items, kind: SLOT_KIND[slot], keep: key(slot) }); };
  /** carry on where it was left, or start with `items` */
  const go = (slot: Slot, items: WeekItem[]) => {
    const r = paused(slot);
    const old = r && unpack(week, r.i, r.data as Saved);
    if (!old) { fresh(slot, items); return; }
    const all = old.pool.length ? old.pool : old.steps.filter(x => x.kind === 'q' && !x.retry).map(x => x.it);
    setAsk(null);
    setRun({ items: all, kind: SLOT_KIND[slot], old, keep: key(slot) });
  };
  const toSpell = spellItems(week, marksOf(s, week.id), today);
  if (run?.kind === 'match') return <Match week={week} items={run.items} old={run.old} keep={run.keep} onSpell={toSpell.length ? () => go('spell', toSpell) : undefined} onExit={leave} />;
  if (run?.kind === 'spell') return <Spell week={week} items={run.items} old={run.old} keep={run.keep} onExit={leave} />;
  if (run) return <Run week={week} items={run.items} learn={run.kind === 'learn'} old={run.old} keep={run.keep} onMatch={() => fresh('today', run.items)} onExit={leave} />;

  const marks = marksOf(s, week.id);
  const queue = todayItems(week, marks, today);
  const good = week.items.filter(it => marks[it.en]?.ok).length;
  const weak = week.items.filter(it => marks[it.en] && !marks[it.en].ok);
  const spelled = week.items.filter(it => marks[it.en]?.sp === 2).length;
  const left = week.test ? daysBetween(today, week.test) : undefined;
  const at = (slot: Slot) => { const r = paused(slot); return r && `${r.i + 1}/${r.n}`; };
  const main: Slot = !paused('learn') && paused('today') ? 'today' : 'learn';
  const spellNote = week.items.some(it => (marks[it.en]?.sp ?? 0) < 2 && marks[it.en]?.spDay === today) ? '明天再拼' : spelled === week.items.length ? '都會拼了' : '先練今天的';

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
          <span>{left === undefined ? '還沒考' : left > 0 ? <>還有 <b>{left}</b> 天</> : left === 0 ? <b>今天考試</b> : '已考完'}</span>
          <span><b>{good}</b> / {week.items.length}</span>
        </div>
        <div className="pbar thick"><div style={{ width: `${(good / week.items.length) * 100}%` }} /></div>
        <div className="wspell"><Icon name="pencil" size={16} /> 會拼 {spelled}</div>
        {(at(main) || queue.length > 0) && (
          <button className="primary big start" onClick={() => go(main, queue)}>
            <Icon name="play" size={28} fill /> {at(main) ? <>{main === 'today' ? '繼續配中文' : '繼續'} <small>{at(main)}</small></> : `今天的 ${queue.length} 個`}
          </button>
        )}
        {!at(main) && queue.length === 0 && (left === undefined || left >= 0) && <div className="alldone"><Icon name="check" size={32} /> 今天的完成了！</div>}
        <div className="row2">
          {weak.length > 0 && <button className="secondary" onClick={() => setRun({ items: weak, kind: 'say' })}><Icon name="repeat" /> 不會的 {weak.length} 個</button>}
          <button className="secondary" onClick={() => (at('say') ? setAsk('say') : fresh('say', shuffle(week.items)))}><Icon name="speaker" /> 唸 {at('say') ?? `${week.items.length} 個`}</button>
          <button className="secondary" onClick={() => (at('match') ? setAsk('match') : fresh('match', week.items))}><Icon name="target" /> 配中文 {at('match') ?? `${week.items.length} 個`}</button>
          <button className="secondary spellbtn" disabled={!at('spell') && toSpell.length === 0} onClick={() => go('spell', toSpell)}>
            <Icon name="pencil" /> <span>拼字{at('spell') || toSpell.length > 0 ? ` ${at('spell') ?? `${toSpell.length} 個`}` : <small>{spellNote}</small>}</span>
          </button>
        </div>
      </section>

      <WordRows items={week.items} week={week} />

      {ask && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setAsk(null)}>
          <div className="sheet" onClick={e => e.stopPropagation()}>
            <p>上次做到 {at(ask)}</p>
            <div className="row2">
              <button className="secondary" onClick={() => fresh(ask, shuffle(week.items))}>重新開始</button>
              <button className="primary" onClick={() => go(ask, week.items)}>繼續</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
