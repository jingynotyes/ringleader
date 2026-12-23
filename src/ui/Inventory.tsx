import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { HeldId, Rarity } from '../types';
import { CRATE_PRICE, HELD, HELD_IDS, heldDesc } from '../content';
import type { Save } from '../meta/save';
import { buyCrate, carried, crateEmpty, crateOdds, toggleHeld, type Prize } from '../meta/crate';
import { drawCrate } from '../art/index';
import { audio } from '../audio/audio';
import { Btn, HeldIcon, Sprite, Ticket, calm } from './bits';

const RARITY: Record<Rarity, string> = { common: 'Common', rare: 'Rare', legendary: 'Legendary' };
const SHAKE = 750;

const Pips = ({ id, level }: { id: HeldId; level: number }) => (
  <span className="pips" role="img" aria-label={`Level ${level} of ${HELD[id].levels.length}`}>{HELD[id].levels.map((_, i) => <i key={i} className={i < level ? 'on' : ''} />)}</span>
);

export function Inventory({ save }: { save: Save }) {
  // While the crate rattles, everything on show stays as it was, so the shelf cannot give the prize away.
  const [before, setBefore] = useState<Save | null>(null);
  const [prize, setPrize] = useState<Prize | null>(null);
  const opened = useRef(0), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const s = before ?? save, shaking = !!before;
  const empty = crateEmpty(s), poor = s.tickets < CRATE_PRICE, odds = crateOdds(s), hand = carried(s);
  const owned = HELD_IDS.filter((id) => s.items[id]).length;

  const open = () => {
    if (shaking) return;
    const was = save, won = buyCrate();
    if (!won) { audio.play('crickets'); return; }
    setPrize(null); setBefore(was);
    audio.play('ticket');
    if (!calm()) audio.play('growl', 0.3);
    timer.current = window.setTimeout(() => {
      opened.current = performance.now() / 1000;
      setBefore(null); setPrize(won);
      audio.play(HELD[won.id].rarity === 'legendary' ? 'legendary' : HELD[won.id].rarity === 'rare' ? 'jackpot' : 'unlock');
    }, calm() ? 60 : SHAKE);
  };

  return (
    <div className="inventory">
      <section className="crate" aria-label="Crate">
        <div className={`crate-stage${prize ? ` won r-${HELD[prize.id].rarity}` : ''}`}>
          <Sprite className="crate-box" size={220} live draw={(c, size, t) => drawCrate(c, size, t, prize ? (calm() ? 1 : Math.min(1, Math.max(0, (t - opened.current) / 0.35))) : 0, shaking && !calm() ? 1 : 0)} />
          {prize && <div className="crate-prize" key={save.crates}><HeldIcon id={prize.id} size={112} /></div>}
        </div>
        <div className="crate-side">
          <div className="crate-say" role="status">
            {prize ? <>
              <h3>{HELD[prize.id].name}</h3>
              <p className="tally">{RARITY[HELD[prize.id].rarity]}, {prize.level > 1 ? `now level ${prize.level}` : 'new'}{prize.taken ? '. You are holding it.' : ''}</p>
              <p>{heldDesc(prize.id, prize.level)}</p>
            </> : shaking ? <h3>Something is moving</h3> : <>
              <h3>Mystery crate</h3>
              <p>{empty ? 'You have won everything there is to win. The crate is just a crate now.' : 'One held item, picked by luck. Get one you already have and it goes up a level.'}</p>
            </>}
          </div>
          <Btn className="slab small crate-open" sound="none" disabled={empty || (poor && !shaking)} aria-disabled={shaking} onClick={open}>{prize ? 'Open another' : 'Open a crate'} {!empty && <Ticket n={CRATE_PRICE} />}</Btn>
          {!empty && poor && !shaking && <p className="hint">{CRATE_PRICE - s.tickets} tickets short. Every act you clear pays some.</p>}
          {!empty && <dl className="odds">{(Object.keys(odds) as Rarity[]).map((r) => <div key={r} className={`r-${r}`}><dt>{RARITY[r]}</dt><dd>{Math.round(odds[r])}%</dd></div>)}</dl>}
        </div>
      </section>
      <section className="in-hand">
        <h3>In your hand</h3>
        {hand ? <div className="in-hand-item"><HeldIcon id={hand.id} size={64} /><p><b>{HELD[hand.id].name}</b>{heldDesc(hand.id, hand.level)}</p></div>
          : <p className="hint">{owned ? 'Nothing. Pick something below.' : 'Nothing yet.'}</p>}
        <p className="in-hand-note">You can carry one into a show. The daily show is played empty-handed, so it stays the same for everyone.</p>
      </section>
      <section className="shelf">
        <h3>Inventory <small>{owned}/{HELD_IDS.length}</small></h3>
        <ul>
          {HELD_IDS.map((id, i) => {
            const d = HELD[id], level = s.items[id] ?? 0;
            return <li key={id} style={{ '--i': i } as CSSProperties}>
              {level ? <Btn className={`held r-${d.rarity}`} aria-pressed={s.held === id} disabled={shaking} onClick={() => toggleHeld(id)}>
                <HeldIcon id={id} size={58} /><span><b>{d.name}</b><Pips id={id} level={level} /><span>{heldDesc(id, level)}</span></span>
              </Btn> : <div className="held unknown"><HeldIcon id={id} size={58} /><span><b>Not found yet</b><span>{RARITY[d.rarity]}</span></span></div>}
            </li>;
          })}
        </ul>
      </section>
    </div>
  );
}
