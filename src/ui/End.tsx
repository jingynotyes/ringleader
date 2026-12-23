import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { CritterKind, RunSummary } from '../types';
import { BILLINGS, CHARACTERS, CRITTERS, HANDS, LOOKS, PLACES, PROPS, RIBBONS } from '../content';
import { nextGoal, type RunResult } from '../meta/save';
import { shareText } from '../meta/share';
import { audio } from '../audio/audio';
import { Placing } from './Leaderboard';
import { LookIcon } from './Dressing';
import { Btn, CountUp, Meter, Portrait, PropIcon, Rule, Ticket, fmt } from './bits';

const selectOnMount = (el: HTMLTextAreaElement | null) => { el?.focus(); el?.select(); };

/** Share sheet if there is one, then the clipboard, then a box to copy from by hand. */
function useShare(r: RunSummary) {
  const [say, setSay] = useState('');
  const [manual, setManual] = useState(false);
  const busy = useRef(false);
  const text = shareText(r);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setManual(false); setSay('Copied. Paste it to a friend.');
    } catch { setManual(true); setSay('Copy your score from the box.'); }
  };
  const share = async () => {
    if (busy.current) return; // the share sheet is already up
    busy.current = true;
    setSay('');
    try {
      if (!navigator.share) await copy();
      else await navigator.share({ text }).then(() => { setManual(false); setSay('Shared.'); }, (e: unknown) => {
        // Closing the sheet is a decision, not a failure.
        if ((e as DOMException | null)?.name !== 'AbortError') return copy();
      });
    } finally { busy.current = false; }
  };
  return { text, say, manual, share, close: () => { setManual(false); setSay(''); } };
}

export function EndScreen({ summary: r, result, hidden, company, onReplay, onMenu, onBoard }: { summary: RunSummary; result: RunResult; hidden: boolean; company: 'host' | 'guest' | null; onReplay: () => void; onMenu: () => void; onBoard: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const shareBtn = useRef<HTMLButtonElement>(null);
  const { text, say, manual, share, close } = useShare(r);
  const { newRecords, newFeats, newUnlocks: u, ticketsEarned, save } = result;
  const unlocks = u.props.length + u.chars.length + u.ribbons.length + u.looks.length + (u.billing !== null ? 1 : 0);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    if (!unlocks && !newFeats.length) return;
    const t = setTimeout(() => audio.play('unlock'), 900);
    return () => clearTimeout(t);
  }, [unlocks, newFeats.length]);
  const caught = (Object.entries(r.caught) as [CritterKind, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const goal = nextGoal(save);
  const top = newRecords.find((n) => n === 'High score' || n === 'Daily best');
  const rows: [string, string, string?][] = [
    ['Rings closed', fmt(r.loops)],
    ['Perfect rings', fmt(r.perfects)],
    ['Biggest ring', fmt(r.biggest), 'Biggest ring'],
    ['Best combo', `×${r.bestCombo}`, 'Best combo'],
    [r.bestHand ? `Best hand, ${HANDS[r.bestHand.hand].name}` : 'Best hand', r.bestHand ? fmt(r.bestHand.total) : 'None', 'Best hand'],
    r.place ? ['Night reached', String(r.act), 'Furthest night'] : ['Act reached', String(r.act), 'Furthest act'],
  ];
  return (
    <div className="scrim end-scrim" inert={hidden}>
      <div className="poster end" role="dialog" aria-modal="true" aria-labelledby="end-title" ref={ref} tabIndex={-1}>
        <div className="end-scroll">
          <header>
            <h2 id="end-title">{r.won ? (r.place ? PLACES[r.place].won : 'Standing ovation') : 'The show is over'}</h2>
            <p className="cause">{r.cause}</p>
          </header>
          {unlocks > 0 && <section className="reveals fresh" aria-label="New unlocks">
            <ul>
              {u.chars.map((c, i) => <li key={c} className="reveal" style={{ '--i': i } as CSSProperties}><Portrait kind={c} size={72} live /><p><b>{CHARACTERS[c].name}</b>New ringleader. Works for free, somehow.</p></li>)}
              {u.props.map((p, i) => <li key={p} className="reveal" style={{ '--i': i + 1 } as CSSProperties}><PropIcon id={p} size={60} /><p><b>{PROPS[p].name}</b>{PROPS[p].desc}</p></li>)}
              {u.ribbons.map((x) => <li key={x} className="reveal"><span className="swatch" style={{ background: `repeating-linear-gradient(115deg, ${RIBBONS[x].colors.map((c, i) => `${c} ${i * 12}px ${(i + 1) * 12}px`).join(',')})` }} /><p><b>{RIBBONS[x].name}</b>New ribbon in the dressing room.</p></li>)}
              {u.looks.map(({ slot, id }) => <li key={slot + id} className="reveal"><LookIcon slot={slot} id={id} char={r.char} size={60} /><p><b>{LOOKS[slot][id].name}</b>New {slot} in the dressing room.</p></li>)}
              {u.billing !== null && <li className="reveal"><span className="swatch bill-swatch">{u.billing + 1}</span><p><b>{BILLINGS[u.billing].name}</b>New billing. {BILLINGS[u.billing].desc}</p></li>}
            </ul>
          </section>}
          <div className="end-main">
            <section className="end-score">
              <p className="end-by">{CHARACTERS[r.char].name}, {r.daily ? 'daily show' : r.place ? `${PLACES[r.place].name}, ${BILLINGS[r.billing].name}` : BILLINGS[r.billing].name}{r.party ? `, ${r.party} riders` : ''}{top && <span className="stamp big">{top}</span>}</p>
              <p className={`final${r.score >= 1e6 ? ' long' : ''}`}><CountUp to={r.score} ms={1100} delay={200} /></p>
              <p className="end-tickets"><Ticket n={ticketsEarned} /> earned, {fmt(save.tickets)} in the tin</p>
              <Placing summary={r} save={save} onOpen={onBoard} />
              {goal && <div className="goal"><p><b>{goal.label}</b><span>{goal.have >= goal.need ? 'Affordable. Visit the dressing room.' : goal.unit === 'tickets' ? `${fmt(goal.have)} of ${fmt(goal.need)} tickets` : `${goal.unit}, ${fmt(goal.have)} so far`}</span></p><Meter have={goal.have} need={goal.need} label={goal.label} /></div>}
              {caught[0] && <div className="fav"><Portrait kind={caught[0][0]} size={64} live /><p>Favourite critter: <b>{CRITTERS[caught[0][0]].name}</b><br />Caught {fmt(caught[0][1])}. They will remember this.</p></div>}
            </section>
            <section>
              <ul className="ledger">
                {rows.map(([k, v, rec], i) => <li key={k} style={{ '--i': i } as CSSProperties}><span>{k}</span>{rec && newRecords.includes(rec) && <em className="stamp">Record</em>}<b>{v}</b></li>)}
              </ul>
            </section>
          </div>
          {newFeats.length > 0 && <section className="reveals">
            <Rule />
            <ul>
              {newFeats.map((f, i) => <li key={f.id} className="feat-line" style={{ '--i': i + 2 } as CSSProperties}><p><b>{f.name}</b>{f.desc}</p><Ticket n={f.reward} /></li>)}
            </ul>
          </section>}
        </div>
        <div className={`share${say || manual ? ' open' : ''}`}>
          {manual && <textarea readOnly rows={5} value={text} aria-label="Your score, ready to copy" spellCheck={false}
            ref={selectOnMount} onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => { if (e.key === 'Escape') { close(); shareBtn.current?.focus(); } }} />}
          <p role="status">{say}</p>
        </div>
        <footer>
          {company === 'guest' ? <p className="end-wait">Your host can start another show</p> : <Btn className="slab" onClick={onReplay}>Again <kbd>R</kbd></Btn>}
          <Btn ref={shareBtn} className="slab share-btn" onClick={() => void share()}>Share</Btn>
          <Btn className="line ink" onClick={onMenu}>{company ? 'Back to the party' : 'Menu'}</Btn>
        </footer>
      </div>
    </div>
  );
}
