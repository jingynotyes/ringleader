import { useEffect, useRef, useState } from 'react';
import { Btn, CountUp } from './bits';

export function PauseMenu({ hidden, restartKey, onResume, onRestart, onSettings, onQuit }: { hidden: boolean; restartKey: boolean; onResume: () => void; onRestart: () => void; onSettings: () => void; onQuit: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className="pause" role="dialog" aria-modal="true" aria-label="Paused" inert={hidden} ref={ref} tabIndex={-1}>
      <h2>Hold the show</h2>
      <Btn className="slab" onClick={onResume}>Keep riding</Btn>
      <Btn className="line" onClick={onSettings}>Settings</Btn>
      <Btn className="line" onClick={onRestart}>Restart {restartKey && <kbd>R</kbd>}</Btn>
      <Btn className="line" onClick={onQuit}>Quit to menu</Btn>
      <p className="pause-note">Your run is saved at the start of each act.</p>
    </div>
  );
}

export function Victory({ score, onChoose }: { score: number; onChoose: (go: boolean) => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 500); return () => clearTimeout(t); }, []);
  return (
    <div className="victory" role="dialog" aria-modal="true" aria-label="You finished the show">
      <p>Against all advice</p>
      <h2>You finished the show</h2>
      <p className="victory-score"><CountUp to={score} delay={300} /></p>
      <div className="row">
        <Btn className="slab" disabled={!ready} onClick={() => onChoose(false)}>Take a bow</Btn>
        <Btn className="slab alt" disabled={!ready} onClick={() => onChoose(true)}>Encore</Btn>
      </div>
      <p className="victory-note">A bow banks the win. An encore keeps going until you do not.</p>
    </div>
  );
}
