import { Fragment, useEffect, useState } from 'react';
import type { CharacterId, RunSummary } from '../types';
import { BILLINGS, CHARACTERS } from '../content';
import type { Save } from '../meta/save';
import { counts, fetchBoard, hasBoard, ordinal, retire, ride, submit, suggestName, type Board, type Row, type Standing } from '../meta/board';
import { dateKey } from '../meta/daily';
import { FIRST, LAST } from '../meta/names';
import { Btn, Portrait, fmt } from './bits';

const isChar = (c: string): c is CharacterId => Object.hasOwn(CHARACTERS, c);

export function Leaderboard({ save, start }: { save: Save; start: 'daily' | 'all' }) {
  const [tab, setTab] = useState(start);
  const [board, setBoard] = useState<Board | 'loading' | 'failed'>('loading');
  const [asked, setAsked] = useState(0);
  const [naming, setNaming] = useState(false);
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
      {(!rider || naming) && <SignUp current={rider?.name} onDone={() => setNaming(false)} />}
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
      {rider && !naming && <You name={rider.name} onRename={() => setNaming(true)} />}
    </div>
  );
}

function Line({ r, daily }: { r: Row; daily: boolean }) {
  const about = [r.act > 0 && `Act ${r.act}`, !daily && BILLINGS[r.billing]?.name].filter(Boolean).join(', ');
  return (
    <li className={`${r.you ? 'you' : ''}${r.rank <= 3 ? ' podium' : ''}`}>
      <i>{fmt(r.rank)}</i>
      <span className="who">{isChar(r.char) && <Portrait kind={r.char} size={46} label={CHARACTERS[r.char].name} />}</span>
      <p><b>{r.name}</b>{r.you && <em>You</em>}<small>{about}</small></p>
      <strong>{fmt(r.score)}</strong>
    </li>
  );
}

function SignUp({ current, onDone }: { current?: string; onDone: () => void }) {
  const [name, setName] = useState(() => current ?? suggestName());
  const [say, setSay] = useState('');
  const [busy, setBusy] = useState(false);
  const [a, b] = name.split(' ');
  const go = async () => {
    setBusy(true); setSay('');
    try { await ride(name); onDone(); } catch { setSay('That did not go through. Try again in a moment.'); setBusy(false); }
  };
  return (
    <section className="signup">
      <h3>{current ? 'Change your stage name' : 'Get on the board'}</h3>
      <div className="signup-name">
        <select aria-label="First word of your stage name" value={a} onChange={(e) => setName(`${e.target.value} ${b}`)}>{FIRST.map((w) => <option key={w}>{w}</option>)}</select>
        <select aria-label="Second word of your stage name" value={b} onChange={(e) => setName(`${a} ${e.target.value}`)}>{LAST.map((w) => <option key={w}>{w}</option>)}</select>
        <Btn className="text" onClick={() => setName(suggestName())}>Surprise me</Btn>
      </div>
      <div className="row">
        <Btn className="slab small" disabled={busy} onClick={() => void go()}>{current ? 'Use this name' : 'Sign up'}</Btn>
        {current && <Btn className="text" onClick={onDone}>Keep {current}</Btn>}
      </div>
      {!current && <p className="hint">Everyone who plays can see your stage name, your ringleader and your best scores.</p>}
      <p className="signup-say" role="status">{say}</p>
    </section>
  );
}

function You({ name, onRename }: { name: string; onRename: () => void }) {
  const [sure, setSure] = useState(false);
  const [say, setSay] = useState('');
  const leave = () => retire().catch(() => { setSure(false); setSay('The scoreboard did not answer. Your scores are still up.'); });
  return (
    <footer className="board-you">
      {sure ? <><p role="alert">Take all your scores off the board?</p><Btn className="slab small" onClick={() => void leave()}>Take them off</Btn><Btn className="text" onClick={() => setSure(false)}>Leave them up</Btn></>
        : <><p role="status">{say || <>You ride as <b>{name}</b></>}</p><Btn className="text" onClick={onRename}>Change name</Btn><Btn className="text danger" onClick={() => { setSay(''); setSure(true); }}>Leave the board</Btn></>}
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
        : at === 'closed' ? 'That board closed before your score came in.'
        : <Btn className="text" onClick={onOpen}>{at.score > r.score ? 'Your best is' : 'You are'} {ordinal(at.rank)} {where}{at.count > 1 ? `, out of ${fmt(at.count)}` : ''}</Btn>}
    </p>
  );
}
