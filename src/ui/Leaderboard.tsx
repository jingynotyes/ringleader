import { Fragment, useEffect, useState, type FormEvent } from 'react';
import type { CharacterId, RunSummary } from '../types';
import { BILLINGS, CHARACTERS } from '../content';
import type { Save } from '../meta/save';
import { Refused, changeAccount, counts, deleteAccount, fetchBoard, hasBoard, logIn, logOut, ordinal, report, signUp, submit, type Board, type Row, type Standing } from '../meta/board';
import { dateKey } from '../meta/daily';
import { NAME_MAX, NAME_MIN, PASS_MIN, validName } from '../meta/username';
import { Btn, Portrait, fmt } from './bits';

const isChar = (c: string): c is CharacterId => Object.hasOwn(CHARACTERS, c);

export function Leaderboard({ save, start }: { save: Save; start: 'daily' | 'all' }) {
  const [tab, setTab] = useState(start);
  const [board, setBoard] = useState<Board | 'loading' | 'failed'>('loading');
  const [asked, setAsked] = useState(0);
  const [editing, setEditing] = useState(false);
  const { rider } = save;
  useEffect(() => {
    let on = true;
    setBoard('loading');
    fetchBoard(tab === 'daily' ? dateKey() : 'all').then((b) => { if (on) setBoard(b); }, () => { if (on) setBoard('failed'); });
    return () => { on = false; };
  }, [tab, asked, rider?.key, rider?.name]);
  const b = typeof board === 'string' ? null : board;
  return (
    <div className="board">
      {(!rider || editing) && <Account key={rider ? 'edit' : 'enter'} current={rider?.name} onDone={() => setEditing(false)} />}
      <div className="tabs" role="tablist">
        <Btn role="tab" aria-selected={tab === 'daily'} className="tab" onClick={() => setTab('daily')}>Today’s show</Btn>
        <Btn role="tab" aria-selected={tab === 'all'} className="tab" onClick={() => setTab('all')}>All time</Btn>
        {b && b.count > 0 && <p className="board-count">{fmt(b.count)} {b.count === 1 ? 'rider' : 'riders'}</p>}
      </div>
      <div className="board-list" aria-busy={board === 'loading'}>
        {board === 'loading' && <p className="nothing" role="status">Counting the scores.</p>}
        {board === 'failed' && <div className="nothing" role="alert"><p>The scoreboard did not answer.</p><Btn className="slab small" onClick={() => setAsked((n) => n + 1)}>Try again</Btn></div>}
        {b && !b.top.length && <p className="nothing">{tab === 'daily' ? 'Nobody has ridden today’s show yet. First place is free.' : 'Nobody is up here yet. First place is free.'}</p>}
        {b && <ol>
          {b.top.map((r) => <Line key={r.rank} r={r} daily={tab === 'daily'} />)}
          {b.you && !b.top.some((r) => r.you) && <Fragment><li className="gap" aria-hidden="true">· · ·</li><Line r={{ ...b.you, you: true }} daily={tab === 'daily'} /></Fragment>}
        </ol>}
      </div>
      {rider && !editing && <You name={rider.name} onEdit={() => setEditing(true)} />}
    </div>
  );
}

function Line({ r, daily }: { r: Row; daily: boolean }) {
  const [flag, setFlag] = useState<'' | 'ask' | 'sent' | 'failed'>('');
  const about = [r.act > 0 && `Act ${r.act}`, !daily && BILLINGS[r.billing]?.name].filter(Boolean).join(', ');
  return (
    <li className={`${r.you ? 'you' : ''}${r.rank <= 3 ? ' podium' : ''}`}>
      <i>{fmt(r.rank)}</i>
      <span className="who">{isChar(r.char) && <Portrait kind={r.char} size={46} label={CHARACTERS[r.char].name} />}</span>
      <p><b>{r.name}</b>{r.you && <em>You</em>}{flag ? <small role="status">{flag === 'ask' ? 'Offensive name?' : flag === 'sent' ? 'Reported. Thank you.' : 'That did not go through.'}</small> : <small>{about}</small>}</p>
      {flag === 'ask' ? <span className="flagging"><Btn className="text danger" onClick={() => void report(r.name).then(() => setFlag('sent'), () => setFlag('failed'))}>Report</Btn><Btn className="text" onClick={() => setFlag('')}>Cancel</Btn></span>
        : <strong>{fmt(r.score)}</strong>}
      {r.you ? <span /> : <Btn className="flag" disabled={!!flag && flag !== 'failed'} aria-label={`Report the name ${r.name}`} title="Report this name" onClick={() => setFlag('ask')}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 15V1.500M3 2.500h9.500l-2.500 3 2.500 3H3" fill="none" stroke="currentColor" strokeWidth="2.200" /></svg></Btn>}
    </li>
  );
}

const WHY: Record<string, string> = {
  name: `Names are ${NAME_MIN} to ${NAME_MAX} letters, numbers or underscores, and start with a letter.`,
  rude: 'That name is not allowed here. Try another.',
  banned: 'This account was blocked because of its name.',
  taken: 'Someone already has that name. Try another.',
  login: 'That name and password do not match.',
  'slow down': 'Too many tries. Wait a minute.',
};

function Account({ current, onDone }: { current?: string; onDone: () => void }) {
  const [mode, setMode] = useState<'new' | 'login' | 'edit'>(current ? 'edit' : 'new');
  const [name, setName] = useState(current ?? '');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [say, setSay] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!validName(name)) { setSay(WHY.name); return; }
    if (mode !== 'login' && password.length < PASS_MIN) { setSay(`Passwords need at least ${PASS_MIN} characters.`); return; }
    setBusy(true); setSay('');
    try {
      await { new: signUp, login: logIn, edit: changeAccount }[mode](name, password);
      onDone();
    } catch (err) {
      setSay((err instanceof Refused && WHY[err.why]) || (err as Error).message.includes('429') && WHY['slow down'] || 'That did not go through. Try again in a moment.');
      setBusy(false);
    }
  };
  const turn = (m: 'new' | 'login') => { setMode(m); setSay(''); };
  return (
    <form className="account" onSubmit={(e) => void go(e)}>
      <h3>{{ new: 'Create an account', login: 'Log in', edit: 'Change name or password' }[mode]}</h3>
      <div className="account-fields">
        <label>Username<input name="username" value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={busy} /></label>
        <label>{mode === 'edit' ? 'Password, new or the same' : 'Password'}<input name="password" type={shown ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} maxLength={100} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={busy} /></label>
        <Btn className="text" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</Btn>
      </div>
      <p className="account-say" role="alert">{say}</p>
      <div className="row">
        <button type="submit" className="btn slab small" disabled={busy}>{busy ? 'One moment' : { new: 'Create account', login: 'Log in', edit: 'Save' }[mode]}</button>
        {mode === 'edit' ? <Btn className="text" onClick={onDone}>Cancel</Btn>
          : <Btn className="text" onClick={() => turn(mode === 'new' ? 'login' : 'new')}>{mode === 'new' ? 'I have an account' : 'I need an account'}</Btn>}
      </div>
      {mode === 'new' && <p className="hint">Everyone can see your username and best scores, so do not use your real name. There is no email, so a lost password can only be changed while you are still logged in.</p>}
    </form>
  );
}

function You({ name, onEdit }: { name: string; onEdit: () => void }) {
  const [sure, setSure] = useState(false);
  const [say, setSay] = useState('');
  const leave = (how: () => Promise<void>) => { setSay(''); how().catch(() => { setSure(false); setSay('The scoreboard did not answer. Try again in a moment.'); }); };
  return (
    <footer className="board-you">
      {sure ? <><p role="alert">Delete {name} and every score? This cannot be undone.</p><Btn className="slab small" onClick={() => leave(deleteAccount)}>Delete it</Btn><Btn className="text" onClick={() => setSure(false)}>Keep it</Btn></>
        : <><p role="status">{say || <>Logged in as <b>{name}</b></>}</p><Btn className="text" onClick={onEdit}>Change</Btn><Btn className="text" onClick={() => leave(logOut)}>Log out</Btn><Btn className="text danger" onClick={() => { setSay(''); setSure(true); }}>Delete account</Btn></>}
    </footer>
  );
}

/** On the end screen: sends the show in, and says where it put you. */
export function Placing({ summary: r, save, onOpen }: { summary: RunSummary; save: Save; onOpen: () => void }) {
  const [at, setAt] = useState<Standing | 'sending' | 'failed' | 'closed'>('sending');
  const signed = !!save.rider;
  useEffect(() => {
    if (!hasBoard || !signed) return;
    let on = true;
    setAt('sending');
    submit(r).then((s) => { if (on) setAt(s ?? 'closed'); }, () => { if (on) setAt('failed'); });
    return () => { on = false; };
  }, [r, signed]);
  if (!hasBoard || !counts(r)) return null;
  const where = r.daily ? 'today' : 'of all time';
  return (
    <p className="placing" role="status">
      {!signed ? <Btn className="text" onClick={onOpen}>Put your score on the leaderboard</Btn>
        : at === 'sending' ? 'Sending your score in.'
        : at === 'failed' ? 'The scoreboard did not answer. Your score goes in next time.'
        : at === 'closed' ? 'This score could not go on the leaderboard.'
        : <Btn className="text" onClick={onOpen}>{at.score > r.score ? 'Your best is' : 'You are'} {ordinal(at.rank)} {where}{at.count > 1 ? `, out of ${fmt(at.count)}` : ''}</Btn>}
    </p>
  );
}
