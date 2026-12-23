import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CharacterId, CritterKind, RibbonId, Settings } from '../types';
import { BILLINGS, CHARACTERS, CHARACTER_IDS, CRITTERS, HANDS, HAND_ORDER, MUTATORS, PROPS, PROP_IDS, RIBBONS, RIBBON_IDS } from '../content';
import { FEATS, FEAT_BY_ID } from '../meta/feats';
import { buy, setSave, type Save } from '../meta/save';
import { dailyFor, dailyStreak } from '../meta/daily';
import { audio } from '../audio/audio';
import { Btn, Meter, Portrait, PropIcon, Rule, Ticket, fmt, keyName } from './bits';
import { RingDemo } from './RingDemo';
import { SettingsPanel } from './Settings';
import { Worlds } from './Worlds';
import type { PanelId } from './Title';

interface Props { id: PanelId; save: Save; onClose: () => void; onSettings: (s: Settings) => void; onDaily: () => void; onStartWorld: () => void; dailyNote?: string }
const TITLES: Record<PanelId, string> = { daily: 'Daily show', worlds: 'Worlds', dressing: 'Dressing room', collection: 'Collection', stats: 'Stats', how: 'How to play', settings: 'Settings' };

export function Panel({ id, save, onClose, onSettings, onDaily, onStartWorld, dailyNote }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => from?.focus?.();
  }, []);
  return (
    <div className="scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section ref={ref} className={`poster poster-${id}`} role="dialog" aria-modal="true" aria-labelledby="poster-title" tabIndex={-1}>
        <header className="poster-head">
          <h2 id="poster-title">{TITLES[id]}</h2>
          {id === 'dressing' && <Ticket n={save.tickets} />}
          <Btn className="close" onClick={onClose} aria-label="Close">Back</Btn>
        </header>
        <div className="poster-body">
          {id === 'daily' && <DailyPanel save={save} onGo={onDaily} note={dailyNote} />}
          {id === 'worlds' && <Worlds save={save} onStart={onStartWorld} />}
          {id === 'dressing' && <Dressing save={save} />}
          {id === 'collection' && <Collection save={save} />}
          {id === 'stats' && <Stats save={save} />}
          {id === 'how' && <HowTo save={save} />}
          {id === 'settings' && <SettingsPanel settings={save.settings} onChange={onSettings} />}
        </div>
      </section>
    </div>
  );
}

function DailyPanel({ save, onGo, note }: { save: Save; onGo: () => void; note?: string }) {
  const d = dailyFor(), rec = save.daily[d.date], streak = dailyStreak(save), c = CHARACTERS[d.char];
  const [y, m, day] = d.date.split('-').map(Number);
  const when = new Date(y, m - 1, day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <div className="daily">
      {note && <p className="daily-note" role="status">{note}</p>}
      <div className="daily-star"><Portrait kind={d.char} size={190} live /></div>
      <div className="daily-bill">
        <p className="lede">{when}. One night only, same show for everyone.</p>
        <h3 className="star-name">{c.name}</h3>
        <p>{c.perk}. {c.flaw}.</p>
        <Rule />
        <ul className="bill">
          {d.mutators.map((id) => <li key={id}><b>{MUTATORS[id].name}</b><span>{MUTATORS[id].desc}</span></li>)}
          <li><b className="with-icon"><PropIcon id={d.prop} size={34} />{PROPS[d.prop].name}</b><span>You start with this. {PROPS[d.prop].desc}</span></li>
        </ul>
      </div>
      <div className="daily-go">
        <Btn className="slab" onClick={onGo}>{rec ? 'Go again' : 'Go on'}</Btn>
        <p>{rec ? <>Today’s best <b>{fmt(rec.score)}</b>, act {rec.act}. Tries: {rec.tries}.</> : 'Try as often as you like. Best score counts.'}
          {streak > 0 && <><br />{streak} {streak === 1 ? 'day' : 'days'} in a row.</>}</p>
      </div>
    </div>
  );
}

const pips = (v: number, lo: number, hi: number) => Math.max(1, Math.min(5, Math.round(1 + ((v - lo) / (hi - lo)) * 4)));

function Dressing({ save }: { save: Save }) {
  const [look, setLook] = useState<CharacterId>(save.char);
  const c = CHARACTERS[look], owned = save.chars.includes(look), u = c.unlock;
  const mystery = !owned && u.type === 'feat';
  const get = (kind: 'char' | 'ribbon', id: CharacterId | RibbonId) => audio.play(buy(kind, id) ? 'unlock' : 'crickets');
  const pick = (id: CharacterId) => { setLook(id); if (save.chars.includes(id)) setSave((s) => ({ ...s, char: id })); };
  return (
    <div className="dressing">
      <div className={`mirror${owned ? '' : ' locked'}`}><Portrait key={look} kind={look} size={240} live={owned} label={c.name} /></div>
      <div className="bio">
        <h3 className="star-name">{c.name}</h3>
        <p className="star-title">{c.title}</p>
        <p className="lede">{c.blurb}</p>
        <ul className="bill">
          <li><b>Good at</b><span>{c.perk}</span></li>
          <li><b>Bad at</b><span>{c.flaw}</span></li>
        </ul>
        <dl className="traits">
          {([['Hats', c.hats], ['Speed', pips(c.speed, 0.85, 1.15)], ['Turning', pips(c.turn, 0.85, 1.18)], ['Ribbon', pips(c.ribbon, 0.6, 1.8)], ['Dash', pips(c.dash, 0.6, 2.2)]] as const).map(([k, v]) =>
            <div key={k}><dt>{k}</dt><dd aria-label={`${v} of 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= v ? 'on' : ''} />)}</dd></div>)}
        </dl>
        {!owned && u.type === 'tickets' && <Btn className="slab small" sound="none" disabled={save.tickets < u.cost} onClick={() => get('char', look)}>Hire for {u.cost}</Btn>}
        {!owned && u.type === 'tickets' && save.tickets < u.cost && <p className="hint">{u.cost - save.tickets} tickets short.</p>}
        {mystery && <p className="hint big">{u.hint}</p>}
        {owned && <p className="hint big">{save.char === look ? 'On tonight.' : ''}</p>}
      </div>
      <div className="roster" role="group" aria-label="Ringleaders">
        {CHARACTER_IDS.map((id) => {
          const have = save.chars.includes(id), cu = CHARACTERS[id].unlock;
          return (
            <Btn key={id} className={`face${look === id ? ' look' : ''}${have ? '' : ' locked'}`} aria-pressed={save.char === id} onClick={() => pick(id)}>
              <Portrait kind={id} size={72} /><span>{CHARACTERS[id].name}</span>
              {!have && (cu.type === 'tickets' ? <Ticket n={cu.cost} /> : <small>Locked</small>)}
            </Btn>
          );
        })}
      </div>
      <div className="ribbons">
        <h3>Ribbon</h3>
        <div role="group" aria-label="Ribbons">
          {RIBBON_IDS.map((id) => {
            const r = RIBBONS[id], have = save.ribbons.includes(id), ru = r.unlock;
            const short = ru.type === 'tickets' && save.tickets < ru.cost;
            return (
              <Btn key={id} sound={have ? 'click' : 'none'} className={`ribbon${have ? '' : ' locked'}`} aria-pressed={save.ribbon === id} aria-disabled={!have && (short || ru.type === 'feat')}
                onClick={() => (have ? setSave((s) => ({ ...s, ribbon: id })) : get('ribbon', id))}>
                <Loop colors={r.colors} /><span>{r.name}</span>
                {!have && (ru.type === 'tickets' ? <Ticket n={ru.cost} /> : ru.type === 'feat' ? <small>{ru.hint}</small> : null)}
              </Btn>
            );
          })}
        </div>
      </div>
      <div className="billing">
        <h3>Billing</h3>
        <div role="group" aria-label="Difficulty">
          {BILLINGS.map((b, i) => (
            <Btn key={b.name} className="bill-row" disabled={i > save.maxBilling} aria-pressed={save.billing === i} onClick={() => setSave((s) => ({ ...s, billing: i }))}>
              <b>{b.name}</b><span>{i > save.maxBilling ? `Finish ${BILLINGS[i - 1].name} first.` : b.desc}</span>
            </Btn>
          ))}
        </div>
      </div>
    </div>
  );
}

function Loop({ colors }: { colors: string[] }) {
  const d = 'M4 44C22 50 60 44 60 22 60 6 30 4 26 20 22 38 52 48 84 40';
  const n = colors.length, seg = 9;
  return (
    <svg viewBox="0 0 88 54" width="88" height="54" aria-hidden="true" fill="none">
      <path d={d} stroke="#1a1230" strokeWidth="12" strokeLinecap="round" />
      {colors.map((c, i) => <path key={i} d={d} stroke={c} strokeWidth="7" strokeDasharray={`${seg} ${seg * (n - 1)}`} strokeDashoffset={-i * seg} />)}
    </svg>
  );
}

const TABS = ['Critters', 'Hands', 'Props', 'Feats'] as const;
function Collection({ save }: { save: Save }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Critters');
  const kinds = Object.keys(CRITTERS) as CritterKind[];
  const got: Record<string, [number, number]> = {
    Critters: [kinds.filter((k) => k in save.found.critters).length, kinds.length],
    Hands: [HAND_ORDER.filter((h) => h in save.found.hands).length, HAND_ORDER.length],
    Props: [PROP_IDS.filter((p) => p in save.found.props).length, PROP_IDS.length],
    Feats: [FEATS.filter((f) => save.feats[f.id]).length, FEATS.length],
  };
  return (
    <>
      <div className="tabs" role="tablist">
        {TABS.map((t) => <Btn key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => setTab(t)}>{t} <small>{got[t][0]}/{got[t][1]}</small></Btn>)}
      </div>
      {tab === 'Critters' && <ul className="album">
        {kinds.map((k) => {
          const n = save.found.critters[k], rumour = CRITTERS[k].secret;
          return <li key={k} className={n === undefined ? 'unknown' : ''}>
            <Portrait kind={k} size={92} live={n !== undefined} />
            <div><h3>{n === undefined ? (rumour ? '? ? ?' : 'At large') : CRITTERS[k].name}</h3><p>{n === undefined ? (rumour ? 'The crew swears it is only a rumour.' : 'Nobody has caught one yet.') : CRITTERS[k].note}</p>{n !== undefined && <p className="tally">Caught {fmt(n)}</p>}</div>
          </li>;
        })}
      </ul>}
      {tab === 'Hands' && <HandList save={save} counts />}
      {tab === 'Props' && <ul className="album props">
        {PROP_IDS.map((p) => {
          const n = save.found.props[p], d = PROPS[p], feat = d.unlock && !save.feats[d.unlock] ? FEAT_BY_ID[d.unlock] : null;
          return <li key={p} className={n === undefined ? 'unknown' : `r-${d.rarity}`}>
            <PropIcon id={p} size={58} />
            <div><h3>{n === undefined && !feat ? 'Unseen' : d.name}</h3><p>{feat ? <>Locked. {feat.desc}</> : n === undefined ? 'Still in a crate somewhere.' : d.desc}</p>{n !== undefined && !feat && <p className="tally">{d.rarity === 'legendary' ? 'Legendary' : d.rarity === 'rare' ? 'Rare' : 'Common'}, {n ? `picked ${n}` : 'never picked'}</p>}</div>
          </li>;
        })}
      </ul>}
      {tab === 'Feats' && <ul className="feats">
        {FEATS.map((f) => {
          const done = !!save.feats[f.id], pr = f.progress?.(save.life);
          return <li key={f.id} className={done ? 'done' : ''}>
            <div><h3>{f.hint && !done ? 'Secret' : f.name}</h3><p>{f.hint && !done ? f.hint : f.desc}</p>
              {!done && !f.hint && pr && pr[1] > 1 && <p className="feat-progress"><Meter have={pr[0]} need={pr[1]} label={f.name} />{fmt(pr[0])} of {fmt(pr[1])}</p>}</div>
            {done ? <span className="stamp">Done</span> : <Ticket n={f.reward} />}
          </li>;
        })}
      </ul>}
    </>
  );
}

export function HandList({ save, counts }: { save: Save; counts?: boolean }) {
  return (
    <ol className="hands">
      {[...HAND_ORDER].reverse().filter((h) => counts || h !== 'empty').map((h) => {
        const d = HANDS[h], n = save.found.hands[h], hide = d.secret && n === undefined;
        return <li key={h} className={counts && n === undefined ? 'unknown' : ''}>
          <b>{hide ? '? ? ?' : d.name}</b><span>{hide ? 'You will know it when you see it' : d.desc}</span>
          <strong>{hide ? '×?' : `×${d.mult}`}</strong>{counts && <small>{n ? `made ${fmt(n)}` : 'not yet'}</small>}
        </li>;
      })}
    </ol>
  );
}

function Stats({ save }: { save: Save }) {
  const { best, life } = save;
  const fav = (Object.entries(life.caught) as [CritterKind, number][]).sort((a, b) => b[1] - a[1])[0];
  const h = Math.floor(life.time / 3600), m = Math.floor((life.time % 3600) / 60);
  if (!life.runs) return <p className="nothing">No shows yet. The books have never looked cleaner.</p>;
  return (
    <div className="stats">
      <section>
        <h3>Records</h3>
        <ul className="ledger">
          {BILLINGS.map((b, i) => (i <= save.maxBilling || best.score[i] > 0) && <li key={b.name} className={i === 0 ? 'lead' : ''}><span>{b.name} high score</span><b>{fmt(best.score[i])}</b></li>)}
          <li><span>Furthest act</span><b>{best.act}</b></li>
          <li><span>Best combo</span><b>{best.combo}</b></li>
          <li><span>Biggest ring</span><b>{best.biggest}</b></li>
          <li><span>Best hand{best.hand && `, ${HANDS[best.hand.hand].name}`}</span><b>{best.hand ? fmt(best.hand.total) : '0'}</b></li>
        </ul>
      </section>
      <section>
        <h3>Career</h3>
        <ul className="ledger">
          <li><span>Shows performed</span><b>{fmt(life.runs)}</b></li>
          <li><span>Shows finished</span><b>{fmt(life.wins)}</b></li>
          <li><span>Time unable to stop</span><b>{h ? `${h}h ${m}m` : `${m}m`}</b></li>
          <li><span>Rings closed</span><b>{fmt(life.loops)}</b></li>
          <li><span>Perfect rings</span><b>{fmt(life.perfects)}</b></li>
          <li><span>Hats lost</span><b>{fmt(life.hatsLost)}</b></li>
          <li><span>Near misses</span><b>{fmt(life.closeCalls)}</b></li>
          {fav && <li><span>Most caught, {CRITTERS[fav[0]].name}</span><b>{fmt(fav[1])}</b></li>}
        </ul>
      </section>
      <section className="recent">
        <h3>Last shows</h3>
        <ul className="ledger">
          {save.runs.map((r) => <li key={r.at}><span><em>{CHARACTERS[r.char].name}, act {r.act}{r.daily ? ', daily' : ''}.</em> {r.cause}</span><b>{fmt(r.score)}</b></li>)}
        </ul>
      </section>
    </div>
  );
}

function HowTo({ save }: { save: Save }) {
  const b = save.settings.bindings;
  const K = ({ c }: { c: string }) => <kbd>{keyName(c)}</kbd>;
  const touch = matchMedia('(pointer: coarse)').matches;
  const step = (h: string, p: ReactNode) => <li><h3>{h}</h3><p>{p}</p></li>;
  return (
    <div className="how">
      <RingDemo />
      <ol className="steps">
        {step('You cannot stop.', touch ? 'Hold a finger down and pull the way you want to go.' : <>Steer with the mouse or <K c={b.up} /><K c={b.left} /><K c={b.down} /><K c={b.right} />.</>)}
        {step('Close the ring.', 'Cross your own ribbon. Everything inside is rounded up.')}
        {step('Match the species.', 'Chips for each critter, times mult for the hand. Perfect rings pay double.')}
        {step('Keep your hats.', touch ? 'Bumping into anyone costs one. The Dash button, or a second finger, gets you out of trouble.' : <>Bumping into anyone costs one. <K c={b.dash} /> or a click dashes you out of trouble.</>)}
        {step('Fill the bar in time.', 'Every act has a quota. Every third act has a boss. Between acts, pick a prop.')}
      </ol>
      <div className="how-hands"><h3>What a ring is worth</h3><HandList save={save} /></div>
    </div>
  );
}
