import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { DraftOption, PropId } from '../types';
import { PROPS, partners } from '../content';
import { audio } from '../audio/audio';
import { Btn, PropIcon, calm } from './bits';

const RARITY = { common: 'Common', rare: 'Rare', legendary: 'Legendary' } as const;

export function Draft({ options, bag, rerolls, company, onPick, onReroll }: { options: DraftOption[]; bag: PropId[]; rerolls: number; company: boolean; onPick: (id: PropId) => void; onReroll: () => void }) {
  const [chosen, setChosen] = useState<PropId | null>(null);
  const born = useRef(performance.now());
  const row = useRef<HTMLDivElement>(null);
  const pick = useCallback((id: PropId) => {
    // Ignore the frantic clicking left over from the last act.
    if (chosen || performance.now() - born.current < 320) return;
    setChosen(id);
    audio.play(PROPS[id].rarity === 'legendary' ? 'legendary' : 'click');
    window.setTimeout(() => onPick(id), calm() ? 60 : 340);
  }, [chosen, onPick]);
  const reroll = useCallback(() => {
    if (chosen || rerolls <= 0 || performance.now() - born.current < 320) return;
    audio.play('click');
    onReroll();
  }, [chosen, rerolls, onReroll]);

  useEffect(() => {
    const t = options.map((o, i) => window.setTimeout(() => audio.play(PROPS[o.id].rarity === 'legendary' ? 'legendary' : 'card', i), calm() ? 0 : 90 + i * 110));
    return () => t.forEach(clearTimeout);
  }, [options]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (n && options[+n[1] - 1]) { e.preventDefault(); pick(options[+n[1] - 1].id); }
      else if (e.code === 'KeyR') { e.preventDefault(); reroll(); }
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        const cards = [...row.current!.querySelectorAll('button')], i = cards.indexOf(document.activeElement as HTMLButtonElement);
        const step = e.code === 'ArrowRight' ? 1 : -1;
        cards[i < 0 ? (step > 0 ? 0 : cards.length - 1) : (i + step + cards.length) % cards.length]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [options, pick, reroll]);

  return (
    <div className={`draft${chosen ? ' done' : ''}`} role="dialog" aria-label="Pick a prop">
      <h2>Pick a prop</h2>
      {chosen && company && <p className="draft-wait" role="status">Waiting for your friends to pick</p>}
      <div className="deal" ref={row}>
        {options.map((o, i) => {
          const p = PROPS[o.id], pals = partners(o.id, bag);
          return (
            <Btn key={o.id} sound="none" className={`card r-${p.rarity}${chosen === o.id ? ' chosen' : ''}`} style={{ '--i': i, '--n': i - (options.length - 1) / 2 } as CSSProperties} onClick={() => pick(o.id)}
              aria-label={`${p.name}, ${RARITY[p.rarity]}. ${p.desc}${pals.length ? ` Works with your ${pals.map((q) => PROPS[q].name).join(', ')}.` : ''}`}>
              <span className="card-in">
                <span className="card-art"><PropIcon id={o.id} size={132} />
                  {pals.length > 0 && <span className="pals"><b>Works with</b>{pals.slice(0, 3).map((q) => <PropIcon key={q} id={q} size={30} />)}</span>}</span>
                <span className="card-text">
                  <strong>{p.name}</strong>
                  <span className="card-desc">{p.desc}</span>
                  <span className="card-foot"><em>{RARITY[p.rarity]}</em>{o.owned > 0 ? <span>You have {o.owned}</span> : p.max === 1 ? <span>One of a kind</span> : <span>New</span>}</span>
                </span>
                <kbd>{i + 1}</kbd>
              </span>
            </Btn>
          );
        })}
      </div>
      <Btn className="reroll" sound="none" disabled={rerolls <= 0} onClick={reroll}>{rerolls > 0 ? <>Send them back <kbd>R</kbd> <small>{rerolls} left</small></> : 'No more swaps'}</Btn>
    </div>
  );
}
