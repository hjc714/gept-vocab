import { useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { getSavedData, isDataFile, saveData, type Bank } from '../data';
import { dueWords } from '../session';
import { isLeech, level } from '../srs';
import { replaceState, resetAll, streak, updateSettings, useStore } from '../store';
import type { AppState } from '../types';
import { addDays, dayKey, daysBetween } from '../utils';
import { dateLabel, sortWeeks, type Week, type WeekStatus } from '../weeks';

const SYNC_MSG: Record<WeekStatus, string> = { ok: '已是最新', locked: '請輸入密碼', badpass: '密碼不對，請再輸入一次', offline: '連不上網路，請稍後再試' };

function WeekSetup({ weeks, sync }: { weeks: Week[]; sync: (pass?: string) => Promise<WeekStatus> }) {
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(weeks.length === 0);
  const go = async (p?: string) => {
    setBusy(true); setMsg('');
    const r = await sync(p);
    setBusy(false); setMsg(SYNC_MSG[r]);
    if (r === 'ok') { setPass(''); setAsk(false); }
    if (r === 'badpass' || r === 'locked') setAsk(true);
  };
  return (
    <section className="pcard">
      <h3>本週單字</h3>
      {weeks.length > 0 && <p>{sortWeeks(weeks).slice(0, 4).map(w => `${dateLabel(w.test)}${w.title}`).join('、')}</p>}
      <form className="row2" onSubmit={e => { e.preventDefault(); go(ask ? pass : undefined); }}>
        {ask && <input id="weekpass" className="sbox" value={pass} onChange={e => setPass(e.target.value)} placeholder="密碼" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} />}
        <button className="secondary" disabled={busy || (ask && !pass.trim())}>{busy ? '讀取中…' : ask ? '開通' : '檢查更新'}</button>
      </form>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}

function Pin({ saved, onOk }: { saved: string; onOk: () => void }) {
  const [v, setV] = useState('');
  const [first, setFirst] = useState('');
  const [msg, setMsg] = useState(saved ? '輸入家長密碼' : '設定 4 位數家長密碼');
  const press = (d: string) => {
    const n = (v + d).slice(0, 4);
    setV(n);
    if (n.length < 4) return;
    setTimeout(() => {
      setV('');
      if (saved) { if (n === saved) onOk(); else setMsg('密碼不對，再試一次'); return; }
      if (!first) { setFirst(n); setMsg('再輸入一次確認'); return; }
      if (n === first) { updateSettings({ pin: n }); onOk(); } else { setFirst(''); setMsg('兩次不一樣，請重新設定'); }
    }, 150);
  };
  return (
    <div className="pin">
      <Icon name="lock" size={40} />
      <p>{msg}</p>
      <div className="dots">{[0, 1, 2, 3].map(i => <i key={i} className={i < v.length ? 'on' : ''} />)}</div>
      <div className="pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'].map((d, i) =>
          d === '' ? <span key={i} /> :
            <button key={i} onClick={() => (d === '<' ? setV(v.slice(0, -1)) : press(d))} aria-label={d === '<' ? '刪除' : d}>
              {d === '<' ? <Icon name="backspace" /> : d}
            </button>)}
      </div>
    </div>
  );
}

export function Parent({ bank, weeks, sync, onExit }: { bank: Bank; weeks: Week[]; sync: (pass?: string) => Promise<WeekStatus>; onExit: () => void }) {
  const s = useStore();
  const [ok, setOk] = useState(false);
  const [msg, setMsg] = useState('');
  const [wipe, setWipe] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const dataFile = useRef<HTMLInputElement>(null);

  const today = dayKey();
  const learned = bank.all.filter(e => s.cards[e.word]).length;
  const lvCounts = [1, 2, 3].map(n => bank.all.filter(e => level(s.cards[e.word]) === n).length);
  const total = bank.all.length;
  const due = dueWords(s, bank).length;
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const maxMin = Math.max(5, ...last14.map(d => Math.round((s.days[d]?.seconds ?? 0) / 60)));
  const tot14 = last14.reduce((a, d) => a + (s.days[d]?.total ?? 0), 0);
  const cor14 = last14.reduce((a, d) => a + (s.days[d]?.correct ?? 0), 0);
  const leeches = Object.entries(s.cards).filter(([, r]) => isLeech(r)).sort((a, b) => b[1].lapses - a[1].lapses);
  const daysLeft = s.settings.examDate ? daysBetween(today, s.settings.examDate) : null;
  const remaining = total - learned;
  const perDay = daysLeft && daysLeft > 0 ? Math.ceil(remaining / daysLeft) : null;

  const importWords = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!isDataFile(d)) throw new Error('這不是字表檔');
      await saveData(d);
      setMsg(`已匯入 ${d.list.length} 個字，重新載入中…`);
      setTimeout(() => location.reload(), 800);
    } catch (e) { setMsg('匯入失敗：' + (e as Error).message); }
    ev.target.value = '';
  };

  const exportData = async () => {
    const backup = { kind: 'gept-backup', state: s, data: await getSavedData() };
    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
    const name = `英檢單字備份-${today}.json`;
    const f = new File([blob], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: name }); setMsg('已匯出'); return; }
    } catch { /* user cancelled share → fall back */ }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg('已下載備份檔');
  };
  const importData = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0]; if (!f) return;
    try {
      const raw = JSON.parse(await f.text());
      const st = (raw.kind === 'gept-backup' ? raw.state : raw) as AppState;
      if (st.v !== 1 || typeof st.cards !== 'object') throw new Error('格式不對');
      replaceState(st);
      if (raw.kind === 'gept-backup' && isDataFile(raw.data)) { await saveData(raw.data); setTimeout(() => location.reload(), 800); }
      setMsg(`已還原：${Object.keys(st.cards).length} 個字的紀錄`);
    } catch (e) { setMsg('還原失敗：' + (e as Error).message); }
    ev.target.value = '';
  };

  if (!ok) {
    return (
      <div className="screen session">
        <header className="sbar"><button className="iconbtn" onClick={onExit} aria-label="返回"><Icon name="back" /></button></header>
        <Pin saved={s.settings.pin} onOk={() => setOk(true)} />
      </div>
    );
  }

  return (
    <div className="screen parent">
      <header className="sbar">
        <button className="iconbtn" onClick={onExit} aria-label="返回"><Icon name="back" /></button>
        <h2 className="title">家長頁</h2>
      </header>

      <section className="pcard">
        <div className="kpis">
          <div><b>{learned}</b><span>已學 / {total}</span></div>
          <div><b>{lvCounts[2]}</b><span>精熟</span></div>
          <div><b>{due}</b><span>今天待複習</span></div>
          <div><b>{streak(s)}</b><span>連續天數</span></div>
        </div>
        <div className="stack3">
          {['學習中', '熟悉', '精熟'].map((n, i) => (
            <div key={n} className={'seg l' + (i + 1)} style={{ flexGrow: Math.max(lvCounts[i], 0.0001) }} title={n} />
          ))}
        </div>
        <div className="legend small">{['學習中', '熟悉', '精熟'].map((n, i) => <span key={n}><i className={'sq l' + (i + 1)} />{n} {lvCounts[i]}</span>)}</div>
      </section>

      <section className="pcard">
        <h3>最近 14 天（每天分鐘數）</h3>
        <div className="bars">
          {last14.map(d => {
            const m = Math.round((s.days[d]?.seconds ?? 0) / 60);
            return (
              <div key={d} className="bcol" title={`${d}：${m} 分鐘，${s.days[d]?.total ?? 0} 題`}>
                <span className="bv">{m || ''}</span>
                <div className="b" style={{ height: `${(m / maxMin) * 100}%` }} />
                <span className="bd">{Number(d.slice(8))}</span>
              </div>
            );
          })}
        </div>
        <p className="muted">14 天共 {tot14} 題，答對率 {tot14 ? Math.round((cor14 / tot14) * 100) : 0}%</p>
      </section>

      <section className="pcard">
        <h3>考試進度</h3>
        <label className="field">考試日期 <input id="exam" type="date" value={s.settings.examDate} onChange={e => updateSettings({ examDate: e.target.value })} /></label>
        {daysLeft !== null && daysLeft > 0 && (
          <p>還有 <b>{daysLeft}</b> 天，剩 <b>{remaining}</b> 個字 → 每天約需 <b>{perDay}</b> 個新字</p>
        )}
      </section>

      {leeches.length > 0 && (
        <section className="pcard">
          <h3>頑固字（錯 4 次以上）</h3>
          <div className="chips">{leeches.map(([w, r]) => <span key={w} className="chip"><b>{w}</b> 錯 {r.lapses} 次</span>)}</div>
        </section>
      )}

      <section className="pcard">
        <h3>設定</h3>
        <div className="setrow"><span>音標</span>
          <div className="seg2">
            <button aria-pressed={s.settings.phonetic === 'kk'} onClick={() => updateSettings({ phonetic: 'kk' })}>KK</button>
            <button aria-pressed={s.settings.phonetic === 'ipa'} onClick={() => updateSettings({ phonetic: 'ipa' })}>IPA</button>
          </div>
        </div>
        <div className="setrow"><span>發音速度</span>
          <div className="seg2">
            <button aria-pressed={!s.settings.slow} onClick={() => updateSettings({ slow: false })}>正常</button>
            <button aria-pressed={s.settings.slow} onClick={() => updateSettings({ slow: true })}>慢速</button>
          </div>
        </div>
        <label className="setrow"><span>每天新字（預設）</span>
          <input id="newPerDay" type="number" min={0} max={40} value={s.settings.newPerDay} onChange={e => updateSettings({ newPerDay: Math.max(0, Math.min(40, Number(e.target.value) || 0)) })} />
        </label>
        <label className="setrow"><span>每天複習上限</span>
          <input id="reviewCap" type="number" min={20} max={300} value={s.settings.reviewCap} onChange={e => updateSettings({ reviewCap: Math.max(20, Math.min(300, Number(e.target.value) || 100)) })} />
        </label>
      </section>

      <WeekSetup weeks={weeks} sync={sync} />

      <section className="pcard">
        <h3>單字資料</h3>
        <p>{bank.demo ? '目前是示範版（50 個字）。請匯入完整字表檔。' : `完整版：${bank.all.length} 個字，其中 ${bank.curriculum.length} 個有例句（${bank.version}）`}</p>
        <div className="row2">
          <button className="secondary" onClick={() => dataFile.current?.click()}>匯入字表檔</button>
          <input ref={dataFile} id="words-file" type="file" accept="application/json,.json" hidden onChange={importWords} />
        </div>
      </section>

      <section className="pcard">
        <h3>備份</h3>
        <p className="muted">學習紀錄和字表只存在這台 iPad。建議每週匯出一次（含字表），存到「檔案」或 iCloud。</p>
        <div className="row2">
          <button className="secondary" onClick={exportData}>匯出備份</button>
          <button className="secondary" onClick={() => file.current?.click()}>從備份還原</button>
          <input ref={file} id="restore" type="file" accept="application/json,.json" hidden onChange={importData} />
        </div>
        {msg && <p className="ok">{msg}</p>}
      </section>

      <section className="pcard danger">
        <h3>清除所有學習紀錄</h3>
        <p className="muted">無法復原。請輸入「清除」兩個字再按按鈕。</p>
        <div className="row2">
          <input id="wipe" value={wipe} onChange={e => setWipe(e.target.value)} placeholder="清除" />
          <button className="no" disabled={wipe !== '清除'} onClick={() => { resetAll(); setWipe(''); setMsg('已清除'); }}>清除紀錄</button>
        </div>
        <button className="link" onClick={() => updateSettings({ pin: '' })}>重設家長密碼</button>
      </section>
    </div>
  );
}
