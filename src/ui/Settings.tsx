import { useEffect, useState } from 'react';
import type { Action, Settings } from '../types';
import { DEFAULT_SETTINGS, resetSave } from '../meta/save';
import { audio } from '../audio/audio';
import { Btn, keyName } from './bits';

const ACTIONS: [Action, string][] = [['up', 'Up'], ['left', 'Left'], ['down', 'Down'], ['right', 'Right'], ['dash', 'Dash'], ['pause', 'Pause']];

export function SettingsPanel({ settings: s, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const [waiting, setWaiting] = useState<Action | null>(null);
  const [note, setNote] = useState('');
  const [sure, setSure] = useState(false);
  const [full, setFull] = useState(!!document.fullscreenElement);
  const set = (p: Partial<Settings>) => onChange({ ...s, ...p });

  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const label = (a: Action) => ACTIONS.find(([k]) => k === a)![1].toLowerCase();
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.code || /^(Meta|Tab$|F\d)/.test(e.code)) { setNote('Your browser wants that key. Try another.'); return; }
      if (e.code === 'Escape' && waiting !== 'pause') { setWaiting(null); setNote(''); return; }
      const clash = ACTIONS.find(([a]) => a !== waiting && s.bindings[a] === e.code)?.[0];
      const b = { ...s.bindings, [waiting]: e.code };
      if (clash) b[clash] = s.bindings[waiting]; // swap, so no action is ever left without a key
      onChange({ ...s, bindings: b });
      setNote(clash ? `Swapped. ${keyName(b[clash])} is now ${label(clash)}.` : '');
      setWaiting(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [waiting, s, onChange]);

  const slider = (k: 'music' | 'sfx', label: string) => (
    <label className="slider"><span>{label}</span>
      <input type="range" min={0} max={100} value={Math.round(s[k] * 100)} style={{ '--v': `${s[k] * 100}%` } as React.CSSProperties}
        onChange={(e) => set({ [k]: Number(e.target.value) / 100 })} onPointerUp={() => k === 'sfx' && audio.play('honk')} />
      <b>{Math.round(s[k] * 100)}</b></label>
  );
  const toggle = (label: string, hint: string, on: boolean, flip: () => void) => (
    <Btn className="toggle" role="switch" aria-checked={on} onClick={flip}><span><b>{label}</b><small>{hint}</small></span><i>{on ? 'On' : 'Off'}</i></Btn>
  );
  return (
    <div className="settings">
      <section>
        {slider('music', 'Music')}
        {slider('sfx', 'Sound')}
        {toggle('Screen shake', 'For when things land hard.', s.shake, () => set({ shake: !s.shake }))}
        {toggle('Reduced effects', 'Less confetti, less motion.', s.reducedFx, () => set({ reducedFx: !s.reducedFx }))}
        {document.fullscreenEnabled && toggle('Fullscreen', 'The only way to see a circus.', full, () => { void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); })}
      </section>
      <section>
        <div className="keys">
          {ACTIONS.map(([a, label]) => (
            <Btn key={a} className={`key${waiting === a ? ' waiting' : ''}`} data-capturing={waiting === a || undefined} onClick={() => { setNote(''); setWaiting(waiting === a ? null : a); }} aria-label={`${label}: ${keyName(s.bindings[a])}. Change`}>
              <span>{label}</span><kbd>{waiting === a ? 'Press a key' : keyName(s.bindings[a])}</kbd>
            </Btn>
          ))}
        </div>
        <p className="hint" role="status">{note || 'Arrow keys, mouse and touch always work.'}</p>
        <div className="row">
          <Btn className="text" onClick={() => { setNote('Back to the usual.'); set({ bindings: { ...DEFAULT_SETTINGS.bindings } }); }}>Reset keys</Btn>
          {!sure && <Btn className="text danger" onClick={() => setSure(true)}>Erase my career</Btn>}
        </div>
        {sure && <div className="confirm" role="alert"><p>Tickets, records, everyone you hired. All of it, gone.</p>
          <div className="row"><Btn className="slab small" onClick={() => { resetSave(); setSure(false); setNote('Who are you again?'); }}>Erase it</Btn><Btn className="text" onClick={() => setSure(false)}>Keep it</Btn></div></div>}
      </section>
    </div>
  );
}
