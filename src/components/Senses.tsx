import type { Entry } from '../types';
import { brief, senses } from '../senses';

/** Meanings, one line per part of speech: adj. 出席的 / n. 禮物. `all` = every meaning. */
export function Senses({ entry, all }: { entry: Entry; all?: boolean }) {
  return (
    <span className="senses">
      {(all ? senses(entry) : brief(entry)).map(s => <span key={s.pos}>{s.pos && <i>{s.pos}</i>}{s.zh.join('；')}</span>)}
    </span>
  );
}
