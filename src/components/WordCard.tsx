import { say } from '../speech';
import { useStore } from '../store';
import type { Entry } from '../types';
import { findTarget, phonetic } from '../utils';
import { USAGE } from '../senses';
import { Icon } from './Icon';
import { Senses } from './Senses';

export function SpeakBtn({ text, small, label }: { text: string; small?: boolean; label?: string }) {
  return (
    <button className={small ? 'say sm' : 'say'} onClick={e => { e.stopPropagation(); say(text); }} aria-label={label ?? '念出來'}>
      <Icon name="speaker" size={small ? 18 : 24} />
    </button>
  );
}

export function Highlight({ text, entry }: { text: string; entry: Entry }) {
  const t = entry.full ? findTarget(text, entry.full) : null;
  if (!t) return <>{text}</>;
  return <>{t[0]}<mark>{t[1]}</mark>{t[2]}</>;
}

/** Big word heading: picture, word, phonetic, syllables, speaker. */
export function WordHead({ entry, big }: { entry: Entry; big?: boolean }) {
  const s = useStore();
  const w = entry.full;
  return (
    <div className={big ? 'head big' : 'head'}>
      {w && (w.emoji ? <div className="pic" aria-hidden="true">{w.emoji}</div> : <div className="pic draw"><Icon name="pencil" /></div>)}
      <div className="hw">
        <h2 className="word">{entry.word}</h2>
        {w?.ipa && <div className="ph">{phonetic(w.ipa, s.settings.phonetic)}</div>}
        {w && w.syll !== w.word && <div className="syl">{w.syll}</div>}
      </div>
      <SpeakBtn text={entry.word} />
    </div>
  );
}

/** Full learning card used when a new word is introduced or after a mistake. */
export function WordCard({ entry, compact }: { entry: Entry; compact?: boolean }) {
  const w = entry.full;
  const sentences = w ? (compact ? w.sentences.slice(0, 1) : w.sentences) : [];
  return (
    <article className="card">
      <WordHead entry={entry} big={!compact} />
      <p className="zh"><Senses entry={entry} all /></p>
      {USAGE[entry.word] && <div className="warn">{USAGE[entry.word]}</div>}
      {w && !compact && (
        <>
          <div className="chips">
            {Object.entries(w.forms ?? {}).map(([k, v]) => <span className="chip" key={k}>{k} <b>{v}</b></span>)}
            {(w.colloc ?? []).map(([e, z]) => <span className="chip" key={e}><b>{e}</b> {z}</span>)}
            {(w.derived ?? []).map(([e, z]) => <span className="chip" key={e}>衍生 <b>{e}</b> {z}</span>)}
          </div>
          {w.confuse?.length ? <div className="warn">易混淆：{w.confuse.map(([e, z]) => <span key={e}><b>{e}</b> {z}　</span>)}</div> : null}
          {w.tip ? <div className="warn">{w.tip}</div> : null}
        </>
      )}
      {compact && w?.confuse?.length ? <div className="warn">易混淆：{w.confuse.map(([e, z]) => <span key={e}><b>{e}</b> {z}　</span>)}</div> : null}
      {sentences.length > 0 && (
        <ol className="sents">
          {sentences.map(s => (
            <li key={s.en}>
              <div className="strip" aria-hidden="true">{s.pic}</div>
              <div className="en"><Highlight text={s.en} entry={entry} /></div>
              <SpeakBtn text={s.en} small label="念例句" />
              <div className="sz">{s.zh}</div>
              {s.g && <span className="g">{s.g}</span>}
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
