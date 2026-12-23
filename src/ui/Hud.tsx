import { memo, useEffect, useRef, useState } from 'react';
import type { EngineApi, HandResult, PropId, Species } from '../types';
import { CRITTERS, FINAL_ACT, HANDS, HELD, PLACES, PROPS, heldDesc } from '../content';
import { getSave } from '../meta/save';
import { Btn, Hat, HeldIcon, Portrait, PropIcon, calm, fmt } from './bits';

interface Note { key: number; kind: 'event' | 'late' | 'clear'; name: string; blurb: string }
interface Intro { key: number; act: number; name: string; boss: string | null; line: string | null }

/** Elements the frame loop writes to directly. */
type Slot = 'score' | 'act' | 'bar' | 'fill' | 'sum' | 'time' | 'combo' | 'comboN' | 'comboBar' | 'dash' | 'tickets' | 'clock';

export function Hud({ engine, quiet, held }: { engine: EngineApi; quiet: boolean; held: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const el = useRef<Partial<Record<Slot, HTMLElement | null>>>({});
  const slot = (k: Slot) => (n: HTMLElement | null) => { el.current[k] = n; };
  const [hats, setHats] = useState<[number, number]>([engine.hud.hats, engine.hud.maxHats]);
  const [props, setProps] = useState<PropId[]>([...engine.hud.props]);
  const [tally, setTally] = useState(engine.hud.tally);
  const [hand, setHand] = useState<{ key: number; r: HandResult } | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [intro, setIntro] = useState<Intro | null>(null);
  const [coach, setCoach] = useState<string | null>(null);
  const [toasts, setToasts] = useState<{ key: number; text: string }[]>([]);
  const [hurt, setHurt] = useState(0);
  const [tip, setTip] = useState<PropId | 'held' | null>(null);
  const [carry, setCarry] = useState({ item: engine.hud.held, spent: engine.hud.heldSpent });

  const [orders, setOrders] = useState<Species[][]>(engine.hud.orders);
  const place = engine.hud.place, word = place ? 'Night' : 'Act';

  useEffect(() => {
    let key = 0;
    const timers = new Map<string, number>();
    const after = (id: string, ms: number, fn: () => void) => { clearTimeout(timers.get(id)); timers.set(id, window.setTimeout(fn, ms)); };
    const announce = (n: Omit<Note, 'key'>, ms: number) => { setNote({ ...n, key: ++key }); after('note', ms, () => setNote(null)); };
    const off = engine.on((e) => {
      switch (e.type) {
        case 'hand': setHand({ key: ++key, r: e.result }); after('hand', handTime(e.result), () => setHand(null));
          // the props that did something jump
          if (!calm()) for (const { id } of e.result.added) root.current?.querySelector(`[data-prop=${id}]`)?.animate([{ transform: 'translateY(-15px) scale(1.25) rotate(-8deg)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.6,.4,1)' });
          break;
        case 'actStart':
          setIntro({ key: ++key, act: e.act, name: e.name, boss: e.boss, line: e.bossLine }); setNote(null); setHand(null); setCoach(null);
          after('intro', e.bossLine ? 2300 : 1650, () => setIntro(null)); break;
        case 'actClear': announce({ kind: 'clear', name: `${engine.hud.place ? 'Night' : 'Act'} ${e.act} cleared`, blurb: engine.hud.place ? PLACES[engine.hud.place].cleared : e.overtime ? 'Late, but the crowd stayed.' : 'Take your applause and keep riding.' }, 1800); break;
        case 'event': announce({ kind: 'event', name: e.name, blurb: e.blurb }, 2400); break;
        case 'overtime': announce({ kind: 'late', name: 'Overtime!', blurb: 'Fill the bar before they get you.' }, 2400); break;
        case 'hatLost': setHurt((n) => n + 1); break;
        case 'coach': setCoach(e.text); break;
        case 'toast': { const k = ++key; setToasts((t) => [...t.slice(-2), { key: k, text: e.text }]); after(`t${k}`, 2600, () => setToasts((t) => t.filter((x) => x.key !== k))); break; }
        case 'phase': if (e.phase === 'attract' || e.phase === 'draft') { setHand(null); setNote(null); } break;
      }
    });
    return () => { off(); timers.forEach((t) => clearTimeout(t)); };
  }, [engine]);

  useEffect(() => {
    const h = engine.hud, last: Record<string, unknown> = {};
    let raf = 0, shown = h.score, prev = performance.now();
    /** Touch the DOM only when a value really changed. */
    const put = <T,>(k: string, v: T, write: (v: T) => void) => { if (last[k] !== v) { last[k] = v; write(v); } };
    const text = (k: Slot, v: string) => put(k, v, () => { const n = el.current[k]; if (n) n.textContent = v; });
    const scale = (k: Slot, v: number) => put(`${k}x`, Math.round(Math.max(0, Math.min(1, v)) * 500) / 500, (x) => { const n = el.current[k]; if (n) n.style.transform = `scaleX(${x})`; });
    const flag = (k: Slot | 'root', name: string, on: boolean) => put(`${k}.${name}`, on, () => { (k === 'root' ? root.current : el.current[k])?.classList.toggle(name, on); });
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
      shown = Math.abs(h.score - shown) < 1 || h.score < shown ? h.score : shown + (h.score - shown) * Math.min(1, dt * 9);
      text('score', fmt(shown));
      text('act', h.boss ? h.boss : `${h.place ? 'Night' : 'Act'} ${h.act}, ${h.actName}`);
      text('sum', `${fmt(Math.min(h.actScore, h.quota || h.actScore))} / ${fmt(h.quota)}`);
      flag('bar', 'boss', !!h.boss);
      // A boss bar drains, a quota bar fills.
      const frac = h.quota ? h.actScore / h.quota : 0;
      scale('fill', h.boss ? 1 - frac : frac);
      flag('bar', 'near', !h.boss && frac > 0.8);
      const urgent = !h.overtime && h.timeLeft < 8 && h.timeLeft > 0;
      text('time', h.overtime ? 'Late' : urgent ? h.timeLeft.toFixed(1) : String(Math.ceil(h.timeLeft)));
      flag('clock', 'urgent', urgent);
      flag('clock', 'late', h.overtime);
      flag('combo', 'on', h.combo > 1);
      if (h.combo > 1) {
        put('comboN', h.combo, (v) => { const n = el.current.comboN; if (!n) return; n.textContent = `×${v}`; if (!calm()) n.animate([{ transform: 'scale(1.5) rotate(-6deg)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,1.6,.4,1)' }); });
        flag('combo', 'hot', h.combo >= 5);
      }
      scale('comboBar', h.comboT);
      put('dash', Math.round(h.dash * 200) / 200, (v) => {
        const was = Number(root.current?.style.getPropertyValue('--dash') || 1);
        root.current?.style.setProperty('--dash', String(v));
        root.current?.style.setProperty('--lamps', String(Math.floor(v * 7)));
        if (v < was - 0.4 && !calm()) el.current.dash?.animate([{ transform: 'translateY(9px) scaleY(.94)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.6,.4,1)' });
      });
      flag('root', 'dash-ready', h.dash >= 1);
      text('tickets', fmt(h.tickets));
      put('hats', h.hats * 100 + h.maxHats, () => setHats([h.hats, h.maxHats]));
      put('held', `${h.held?.id}${h.held?.level}${h.heldSpent}`, () => setCarry({ item: h.held, spent: h.heldSpent }));
      put('props', h.props.join(), () => setProps([...h.props]));
      put('tally', h.tally, setTally);
      put('orders', h.orders.join('|'), () => setOrders(h.orders));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  const owned = [...new Set(props)];
  return (
    <div ref={root} className={`hud${quiet ? ' quiet' : ''}${held ? ' held' : ''}`}>
      <div className="hud-score"><span className="sr">Score </span><b ref={slot('score')}>0</b>
        <span className="hud-tickets"><svg viewBox="0 0 26 18" width="22" height="15" aria-hidden="true"><path d="M1 1h24v5a3 3 0 0 0 0 6v5H1v-5a3 3 0 0 0 0-6z" fill="#ffb81f" stroke="#1a1230" strokeWidth="2" /></svg><i ref={slot('tickets')}>0</i><span className="sr"> tickets</span></span>
      </div>
      <div className="hud-act" ref={slot('bar')}>
        <div className="hud-clock" ref={slot('clock')}><b ref={slot('time')} role="timer" aria-live="off">0</b></div>
        <div className="hud-quota">
          <div className="hud-line"><span ref={slot('act')} /><span ref={slot('sum')} /></div>
          <div className="hud-bar"><i ref={slot('fill')} /></div>
        </div>
      </div>
      {orders.length > 0 && <ul className="hud-orders" aria-label="Orders">
        {orders.map((o, i) => <li key={`${i}${o.join()}`} aria-label={o.map((k) => CRITTERS[k].name).join(', ')}>{o.map((k, j) => <Portrait key={j} kind={k} size={40} />)}</li>)}
      </ul>}
      <Btn className="hud-pause" aria-label="Pause" tabIndex={-1} onClick={() => engine.pause()}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 2h4v16H4zM12 2h4v16h-4z" fill="currentColor" /></svg></Btn>
      <div className="hud-combo" ref={slot('combo')}><b ref={slot('comboN')}>×2</b><span>combo</span><div className="hud-drain"><i ref={slot('comboBar')} /></div></div>

      <div className="hud-body">
        <div className="striker" ref={slot('dash')} role="img" aria-label="Dash charge"><Striker /><span>Dash</span></div>
        <div key={hurt} className={`hud-hats${hurt ? ' ouch' : ''}`} role="img" aria-label={`${hats[0]} hats left`}>
          {Array.from({ length: Math.min(9, Math.max(hats[0], hats[1])) }, (_, i) => <Hat key={i} hat={getSave().look.hat} size={40} className={i < hats[0] ? '' : 'gone'} />)}
        </div>
      </div>
      <div className="hud-props">
        {carry.item && <button type="button" tabIndex={-1} className={`hud-prop hud-held r-${HELD[carry.item.id].rarity}${carry.spent ? ' spent' : ''}`} aria-label={`Held item: ${HELD[carry.item.id].name}. ${heldDesc(carry.item.id, carry.item.level)}`}
          onPointerEnter={() => setTip('held')} onPointerLeave={() => setTip(null)}><HeldIcon id={carry.item.id} size={32} /></button>}
        {owned.map((id) => {
          const n = props.filter((p) => p === id).length;
          return <button type="button" key={id} data-prop={id} tabIndex={-1} className={`hud-prop r-${PROPS[id].rarity}`} aria-label={`${PROPS[id].name}. ${PROPS[id].desc}`}
            onPointerEnter={() => setTip(id)} onPointerLeave={() => setTip(null)}>
            <PropIcon id={id} size={32} />{n > 1 && <b>{n}</b>}{tally[id] && <i>{tally[id]}</i>}
          </button>;
        })}
        {tip === 'held' && carry.item && <div className="tip"><b>{HELD[carry.item.id].name}</b>{carry.spent ? 'Used up for tonight.' : heldDesc(carry.item.id, carry.item.level)}</div>}
        {tip && tip !== 'held' && owned.includes(tip) && <div className="tip"><b>{PROPS[tip].name}</b>{PROPS[tip].desc}</div>}
      </div>

      {intro && <div key={intro.key} className={`intro${intro.boss ? ' boss' : intro.line ? ' job' : ''}`}>
        <p>{intro.boss ? (intro.act === FINAL_ACT ? 'Final act' : 'Tonight’s headliner') : intro.act > (place ? PLACES[place].nights.length : FINAL_ACT) ? 'Encore' : `${word} ${intro.act}`}</p>
        <h2>{intro.boss ?? intro.name}</h2>
        {intro.line && <p className="line-said">{intro.line}</p>}
      </div>}
      {hand && !quiet && <HandBanner key={hand.key} r={hand.r} />}
      <div className="hud-low" aria-live="polite">
        {toasts.map((t) => <p key={t.key} className="toast">{t.text}</p>)}
        {note && <div key={note.key} className={`note ${note.kind}`}><h3>{note.name}</h3><p>{note.blurb}</p></div>}
        {coach && !note && <p key={coach} className="coach">{coach}</p>}
      </div>
      <button type="button" className="hud-touch" tabIndex={-1} aria-label="Dash" onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); engine.dash(); }}><i /><span>Dash</span></button>
    </div>
  );
}

/** The dash gauge: a carnival high striker. The puck climbs the tower as the dash recharges and rings the bell when it's ready. */
const Striker = memo(function Striker() {
  return (
    <svg viewBox="0 0 74 168" width="74" height="168" aria-hidden="true">
      <path className="s-burst" d="M37 0l5 12 11-8-3 13 14-1-10 9 13 5-13 5 10 9-14-1 3 13-11-8-5 12-5-12-11 8 3-13-14 1 10-9-13-5 13-5-10-9 14 1-3-13 11 8z" />
      <path d="M12 164l8-20h34l8 20z" fill="#b82a26" stroke="#1a1230" strokeWidth="4" strokeLinejoin="round" />
      <rect x="21" y="40" width="32" height="108" fill="#fff0cf" stroke="#1a1230" strokeWidth="4" />
      {Array.from({ length: 7 }, (_, i) => <rect key={i} className="s-lamp" style={{ '--i': i } as React.CSSProperties} x="25" y={130 - i * 14.6} width="24" height="12" fill={['#58b9e8', '#58b9e8', '#7fe0c0', '#7fe0c0', '#ffb81f', '#ffb81f', '#f0432f'][i]} />)}
      <rect x="34" y="42" width="6" height="104" fill="#1a1230" />
      <g className="s-puck"><rect x="15" y="134" width="44" height="13" rx="3" fill="#f0432f" stroke="#1a1230" strokeWidth="4" /><rect x="20" y="138" width="34" height="3" fill="#ff86a5" /></g>
      <g className="s-bell"><path d="M19 38c0-12 6-21 18-21s18 9 18 21z" fill="#ffb81f" stroke="#1a1230" strokeWidth="4" strokeLinejoin="round" /><path d="M27 33c0-6 3-10 7-11" fill="none" stroke="#fff0cf" strokeWidth="4" strokeLinecap="round" /><circle cx="37" cy="14" r="4.500" fill="#f0432f" stroke="#1a1230" strokeWidth="3" /></g>
    </svg>
  );
});

const tier = (m: number) => (m <= 0 ? 0 : m < 2 ? 1 : m < 5 ? 2 : m < 8 ? 3 : m < 14 ? 4 : 5);
const multText = (m: number) => (Number.isInteger(m) ? fmt(m) : m.toFixed(1));

/** How long the banner stays up: longer for better hands, and when there is more to read. */
const handTime = (r: HandResult) => 1150 + Math.min(500, HANDS[r.hand].mult * 25) + Math.min(700, r.added.length * 175);
const MOST = 5;
/** The first few shares in order. When some have to go, what multiplied the score stays. */
const shown = (r: HandResult) => {
  if (r.added.length <= MOST) return r.added;
  const keep = new Set([...r.added].sort((a, b) => Number(b.to === 'mult') - Number(a.to === 'mult')).slice(0, MOST - 1));
  return r.added.filter((a) => keep.has(a));
};
const HandBanner = memo(function HandBanner({ r }: { r: HandResult }) {
  const total = useRef<HTMLElement>(null), chips = useRef<HTMLElement>(null), mult = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!chips.current || !mult.current || !total.current) return;
    const c = chips.current, m = mult.current, s = total.current;
    const settle = () => { c.textContent = fmt(r.chips); m.textContent = multText(r.mult); s.textContent = fmt(r.total); };
    if (calm()) { settle(); return; }
    let raf = 0;
    const t0 = performance.now();
    // Chips climb, mult climbs, then the total lands on top of both.
    const ease = (now: number, from: number, ms: number) => Math.min(1, Math.max(0, (now - t0 - from) / ms));
    const step = (now: number) => {
      const pm = ease(now, 160, 180), ps = ease(now, 330, 260);
      c.textContent = fmt(r.chips * ease(now, 40, 180));
      m.textContent = pm < 1 ? fmt(r.mult * pm) : multText(r.mult);
      s.textContent = fmt(r.total * (1 - (1 - ps) ** 3));
      if (ps < 1) raf = requestAnimationFrame(step); else settle();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [r]);
  const flair = [r.hitBoss && 'Direct hit', r.perfect && 'Perfect ring'].filter(Boolean).join(', ');
  return (
    <div className={`hand t${tier(HANDS[r.hand].mult)}`} style={{ animationDelay: `0s, ${handTime(r) - 210}ms` }}>
      <h2>{r.name}</h2>
      {r.hand === 'empty' ? <p className="cough">(someone coughs)</p> : <div className="sum">
        <b className="chips" ref={chips}>0</b><i>×</i><b className="mult" ref={mult}>0</b><b className="total" ref={total}>0</b>
      </div>}
      {r.added.length > 0 && <p className="shares">
        {shown(r).map((a, i) => <span key={i} className={`to-${a.to}`} style={{ animationDelay: `${90 + i * 60}ms` }}><PropIcon id={a.id} size={26} />{a.text}</span>)}
        {r.added.length > MOST && <span className="more">{r.added.length - MOST + 1} more</span>}
      </p>}
      {flair && r.hand !== 'empty' && <p className="flair">{flair}</p>}
    </div>
  );
});
