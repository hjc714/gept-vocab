import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadBank, type Bank } from './data';
import { Handwrite } from './screens/Handwrite';
import { Home } from './screens/Home';
import { MapScreen } from './screens/MapScreen';
import { Parent } from './screens/Parent';
import { Placement } from './screens/Placement';
import { Practice } from './screens/Practice';
import { Search } from './screens/Search';
import { Session } from './screens/Session';
import { WeekScreen } from './screens/Week';
import { setSlow } from './speech';
import { useStore } from './store';
import type { Entry, Resume } from './types';
import { savedWeeks, syncWeeks, withWeeks, type Week } from './weeks';

type Route =
  | { name: 'home' }
  | { name: 'session'; reviews: Entry[]; news: Entry[]; resume?: Resume; keep?: boolean }
  | { name: 'practice' | 'handwrite' | 'map' | 'parent' | 'placement' | 'search' | 'week' };

export function App() {
  const s = useStore();
  const [base, setBank] = useState<Bank | null>(null);
  const [weeks, setWeeks] = useState<Week[]>([]);
  const [err, setErr] = useState('');
  const [route, setRoute] = useState<Route>({ name: 'home' });

  useEffect(() => { loadBank().then(setBank).catch(e => setErr(String(e))); }, []);
  const sync = useCallback(async (pass?: string) => {
    const r = await syncWeeks(pass);
    if (r.weeks) setWeeks(r.weeks);
    return r.status;
  }, []);
  // saved lists first (works offline), then look for a new week now and whenever the app is reopened
  useEffect(() => {
    savedWeeks().then(w => { if (w.length) setWeeks(w); }).then(() => sync());
    const again = () => { if (document.visibilityState === 'visible') sync(); };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [sync]);
  const bank = useMemo(() => base && withWeeks(base, weeks), [base, weeks]);
  useEffect(() => { setSlow(s.settings.slow); }, [s.settings.slow]);
  useEffect(() => { window.scrollTo(0, 0); }, [route]);

  if (err) return <div className="loading">資料載入失敗，請重新整理<br /><small>{err}</small></div>;
  if (!bank) return <div className="loading">載入中…</div>;

  const home = () => setRoute({ name: 'home' });
  switch (route.name) {
    case 'session':
      return <Session bank={bank} reviews={route.reviews} news={route.news} resume={route.resume} keep={route.keep} mode={s.settings.mode} onExit={home} />;
    case 'practice': return <Practice bank={bank} onExit={home} />;
    case 'handwrite': return <Handwrite bank={bank} onExit={home} />;
    case 'map': return <MapScreen bank={bank} onExit={home} />;
    case 'parent': return <Parent bank={bank} weeks={weeks} sync={sync} onExit={home} />;
    case 'placement': return <Placement bank={bank} onExit={home} />;
    case 'week': return <WeekScreen weeks={weeks} onExit={home} />;
    case 'search':
      return <Search bank={bank} onExit={home} learn={(e, known) => setRoute({ name: 'session', reviews: known ? [e] : [], news: known ? [] : [e] })} />;
    default:
      return <Home bank={bank} weeks={weeks} go={name => setRoute({ name })} start={(reviews, news, resume) => setRoute({ name: 'session', reviews, news, resume, keep: true })} />;
  }
}
