import { useState, type ReactNode } from 'react';
import type { CharacterId, CoatId, HatId, Look, LookSlot, RibbonId, WheelId } from '../types';
import { BILLINGS, CHARACTERS, CHARACTER_IDS, LOOKS, PAL, PLAIN, RIBBONS, RIBBON_IDS, type LookDef } from '../content';
import { buy, buyLook, ownsLook, setSave, wear, type Save } from '../meta/save';
import { drawHat, drawPortrait, drawRibbon, drawWheel } from '../art/index';
import { audio } from '../audio/audio';
import { Btn, Portrait, Sprite, Ticket } from './bits';

const TABS = ['Cast', 'Hats', 'Coats', 'Wheels', 'Ribbons', 'Billing'] as const;
type Tab = (typeof TABS)[number];
const SLOT: Partial<Record<Tab, LookSlot>> = { Hats: 'hat', Coats: 'coat', Wheels: 'wheel' };

export function Dressing({ save }: { save: Save }) {
  const [tab, setTab] = useState<Tab>('Cast');
  const [star, setStar] = useState<CharacterId>(save.char);
  /** what is on the hook in the open tab: worn if owned, only tried on if not */
  const [trying, setTrying] = useState<string | null>(null);
  const slot = SLOT[tab], cast = tab === 'Cast';
  const char = cast ? star : save.char, seen = save.chars.includes(char);
  const look: Look = slot && trying ? { ...save.look, [slot]: trying } : save.look;
  const ribbon = tab === 'Ribbons' && trying ? (trying as RibbonId) : save.ribbon;
  return (
    <div className="dressing">
      <div className="tabs" role="tablist">
        {TABS.map((t) => <Btn key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => { setTab(t); setTrying(null); setStar(save.char); }}>{t}</Btn>)}
      </div>
      <div className={`mirror${seen ? '' : ' locked'}`}><Mirror key={char} char={char} look={look} ribbon={seen ? ribbon : null} live={seen} /></div>
      <div className="rail">
        {cast && <Cast save={save} star={star} setStar={setStar} />}
        {slot && <Rack label={tab} tickets={save.tickets} on={save.look[slot]} at={trying ?? save.look[slot]} items={LOOKS[slot]}
          owns={(id) => ownsLook(save, slot, id)} icon={(id) => <LookIcon slot={slot} id={id} char={save.char} size={72} />}
          pick={(id) => { setTrying(id); wear(slot, id); }} buy={(id) => buyLook(slot, id)} />}
        {tab === 'Ribbons' && <Rack label={tab} tickets={save.tickets} on={save.ribbon} at={ribbon} items={RIBBONS}
          owns={(id) => save.ribbons.includes(id as RibbonId)} icon={(id) => <Loop colors={RIBBONS[id as RibbonId].colors} />}
          pick={(id) => { setTrying(id); if (save.ribbons.includes(id as RibbonId)) setSave((s) => ({ ...s, ribbon: id as RibbonId })); }} buy={(id) => buy('ribbon', id as RibbonId)} />}
        {tab === 'Billing' && <Billing save={save} />}
      </div>
    </div>
  );
}

/** The ringleader in everything they have on, ribbon included. */
function Mirror({ char, look, ribbon, live }: { char: CharacterId; look: Look; ribbon: RibbonId | null; live: boolean }) {
  return <Sprite size={260} live={live} label={CHARACTERS[char].name} draw={(c, s, t) => {
    if (ribbon) {
      const pts = Array.from({ length: 24 }, (_, i) => { const u = i / 23; return { x: s * (0.06 + u * 0.44), y: s * (0.86 + Math.sin(u * 7 - t * 3) * 0.05 * (1 - u)) }; });
      drawRibbon(c, pts, RIBBONS[ribbon].colors, { width: 17, time: t, hot: 0 });
    }
    drawPortrait(c, char, s, t, look);
  }} />;
}

/** One cosmetic on its own, for shelves and unlock cards. */
export function LookIcon({ slot, id, char, size }: { slot: LookSlot; id: string; char: CharacterId; size: number }) {
  if (slot === 'coat') return <Portrait kind={char} look={{ ...PLAIN, coat: id as CoatId }} size={size} />;
  return <Sprite size={size} draw={(c, s, t) => {
    if (slot === 'hat') { drawHat(c, s / 2, s / 2, -0.08, s / 40, id as HatId); return; }
    c.translate(s / 2, s / 2); c.scale(s / 36, s / 36);
    drawWheel(c, id as WheelId, PAL.mustard, 0.3, 1, t);
  }} />;
}

interface RackProps {
  label: string; tickets: number; on: string; at: string; items: Record<string, Pick<LookDef, 'name' | 'unlock'> & { desc?: string }>;
  owns: (id: string) => boolean; icon: (id: string) => ReactNode; pick: (id: string) => void; buy: (id: string) => boolean;
}
/** A shelf of things to wear. Picking one you own puts it on; anything else can be tried on before paying. */
function Rack({ label, tickets, on, at, items, owns, icon, pick, buy: pay }: RackProps) {
  const it = items[at], u = it.unlock, short = u.type === 'tickets' ? u.cost - tickets : 0;
  return (
    <>
      <div className="tag">
        <div><h3>{it.name}</h3>{it.desc && <p>{it.desc}</p>}</div>
        {owns(at) ? <p className="hint big">On tonight.</p>
          : u.type === 'tickets' ? (short > 0 ? <p className="hint big">{short} tickets short.</p> : <Btn className="slab small" sound="none" onClick={() => audio.play(pay(at) ? 'unlock' : 'crickets')}>Buy for {u.cost}</Btn>)
          : u.type === 'feat' && <p className="hint big">{u.hint}</p>}
      </div>
      <div className="rack" role="group" aria-label={label}>
        {Object.keys(items).map((id) => {
          const have = owns(id), iu = items[id].unlock;
          return (
            <Btn key={id} className={`item${have ? '' : ' locked'}${on === id ? ' worn' : ''}`} aria-pressed={at === id} onClick={() => pick(id)}>
              {icon(id)}<span>{items[id].name}{on === id && <span className="sr">, on</span>}</span>
              {!have && (iu.type === 'tickets' ? <Ticket n={iu.cost} /> : <small>Locked</small>)}
            </Btn>
          );
        })}
      </div>
    </>
  );
}

const pips = (v: number, lo: number, hi: number) => Math.max(1, Math.min(5, Math.round(1 + ((v - lo) / (hi - lo)) * 4)));

function Cast({ save, star, setStar }: { save: Save; star: CharacterId; setStar: (id: CharacterId) => void }) {
  const c = CHARACTERS[star], owned = save.chars.includes(star), u = c.unlock;
  const pick = (id: CharacterId) => { setStar(id); if (save.chars.includes(id)) setSave((s) => ({ ...s, char: id })); };
  return (
    <>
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
        {!owned && u.type === 'tickets' && <Btn className="slab small" sound="none" disabled={save.tickets < u.cost} onClick={() => audio.play(buy('char', star) ? 'unlock' : 'crickets')}>Hire for {u.cost}</Btn>}
        {!owned && u.type === 'tickets' && save.tickets < u.cost && <p className="hint">{u.cost - save.tickets} tickets short.</p>}
        {!owned && u.type === 'feat' && <p className="hint big">{u.hint}</p>}
        {owned && <p className="hint big">{save.char === star ? 'On tonight.' : ''}</p>}
      </div>
      <div className="roster" role="group" aria-label="Ringleaders">
        {CHARACTER_IDS.map((id) => {
          const have = save.chars.includes(id), cu = CHARACTERS[id].unlock;
          return (
            <Btn key={id} className={`face${star === id ? ' look' : ''}${have ? '' : ' locked'}`} aria-pressed={save.char === id} onClick={() => pick(id)}>
              <Portrait kind={id} look={have ? save.look : undefined} size={72} /><span>{CHARACTERS[id].name}</span>
              {!have && (cu.type === 'tickets' ? <Ticket n={cu.cost} /> : <small>Locked</small>)}
            </Btn>
          );
        })}
      </div>
    </>
  );
}

function Billing({ save }: { save: Save }) {
  return (
    <div role="group" aria-label="Difficulty">
      {BILLINGS.map((b, i) => (
        <Btn key={b.name} className="bill-row" disabled={i > save.maxBilling} aria-pressed={save.billing === i} onClick={() => setSave((s) => ({ ...s, billing: i }))}>
          <b>{b.name}</b><span>{i > save.maxBilling ? `Finish ${BILLINGS[i - 1].name} first.` : b.desc}</span>
        </Btn>
      ))}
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
