import { useEffect, useRef, useState } from 'react';
import { PLACES } from '../content';
import type { PlaceId } from '../types';
import { Btn, CountUp } from './bits';

/** `company`: playing with friends, and whether we run the show. */
export function PauseMenu({ hidden, company, restartKey, onResume, onRestart, onSettings, onQuit }: { hidden: boolean; company: 'host' | 'guest' | null; restartKey: boolean; onResume: () => void; onRestart: () => void; onSettings: () => void; onQuit: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className="pause" role="dialog" aria-modal="true" aria-label="Paused" inert={hidden} ref={ref} tabIndex={-1}>
      <h2>Hold the show</h2>
      <Btn className="slab" onClick={onResume}>Keep riding</Btn>
      <Btn className="line" onClick={onSettings}>Settings</Btn>
      {company !== 'guest' && <Btn className="line" onClick={onRestart}>Restart {restartKey && <kbd>R</kbd>}</Btn>}
      <Btn className="line" onClick={onQuit}>{company ? 'Leave this party' : 'Quit to menu'}</Btn>
      <p className="pause-note">{company === 'host' ? 'Paused for everyone. If you leave, the show ends for your friends too.' : company ? 'Paused for everyone.' : 'Your run is saved as you go.'}</p>
    </div>
  );
}

export function Victory({ score, place, waiting, onChoose }: { score: number; place: PlaceId | null; /** someone else decides */ waiting: boolean; onChoose: (go: boolean) => void }) {
  const [ready, setReady] = useState(false);
  const what = place ? PLACES[place].won : 'You finished the show';
  useEffect(() => { const t = setTimeout(() => setReady(true), 500); return () => clearTimeout(t); }, []);
  return (
    <div className="victory" role="dialog" aria-modal="true" aria-label={what}>
      <p>Against all advice</p>
      <h2>{what}</h2>
      <p className="victory-score"><CountUp to={score} delay={300} /></p>
      {waiting ? <p>Your host is choosing between a bow and an encore</p> : <div className="row">
        <Btn className="slab" disabled={!ready} onClick={() => onChoose(false)}>Take a bow</Btn>
        <Btn className="slab alt" disabled={!ready} onClick={() => onChoose(true)}>Encore</Btn>
      </div>}
      <p className="victory-note">A bow banks the win. An encore keeps going until you do not.</p>
    </div>
  );
}
