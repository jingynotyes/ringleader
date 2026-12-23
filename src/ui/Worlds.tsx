// Playing with friends. In the code and in links, a party is a "world"; what players call worlds is in Places.tsx.
import { useEffect, useRef, useState } from 'react';
import { BIG_TOP, BILLINGS, CHARACTERS, PLACE_IDS, PLACES, RIBBONS } from '../content';
import { cleanCode, MAX_RIDERS, party, useWorld } from '../net/party';
import { worldLink } from '../meta/share';
import { setSave, type Save } from '../meta/save';
import { Btn, Portrait } from './bits';

export function Worlds({ save, onStart }: { save: Save; onStart: () => void }) {
  const w = useWorld();
  return w.status === 'lobby' ? <Lobby save={save} onStart={onStart} /> : <Door />;
}

function Door() {
  const w = useWorld();
  const [code, setCode] = useState('');
  const busy = w.status === 'opening' || w.status === 'joining';
  return (
    <div className="worlds">
      <p className="lede">Up to {MAX_RIDERS} friends in the same ring, each from their own screen. If one of you goes down, ring them back in. Cross ribbons with a friend to close a duet.</p>
      <div className="doors">
        <section>
          <h3>Start a party</h3>
          <p>You get a link and a code to send to friends.</p>
          <Btn className="slab" disabled={busy} onClick={() => void party.open()}>{w.status === 'opening' ? 'Starting' : 'Start'}</Btn>
        </section>
        <form onSubmit={(e) => { e.preventDefault(); if (code.length === 5 && !busy) void party.join(code); }}>
          <h3>Join a friend</h3>
          <p><label htmlFor="world-code">Type the five letters they sent you.</label></p>
          <div className="row">
            <input id="world-code" className="code" value={code} onChange={(e) => setCode(cleanCode(e.target.value))} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCDE" disabled={busy} />
            <button type="submit" className="btn slab alt" disabled={busy || code.length < 5}>{w.status === 'joining' ? 'Joining' : 'Join'}</button>
          </div>
        </form>
      </div>
      <p className="worlds-note" role="status">{w.note || (w.status === 'joining' ? `Looking for party ${w.code}.` : '')}</p>
      {w.status === 'joining' && <Btn className="text" onClick={() => party.leave()}>Stop looking</Btn>}
      <p className="hint">Friends connect to each other directly, so their computers see each other’s internet address. Play with people you know.</p>
    </div>
  );
}

function Lobby({ save, onStart }: { save: Save; onStart: () => void }) {
  const w = useWorld();
  const [say, setSay] = useState('');
  const link = worldLink(w.code), alone = w.members.length < 2;
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(''), 3500); return () => clearTimeout(t); }, [say]);
  const invite = async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text: `Join my circus on Ringleader. Party ${w.code}`, url: link }); return; }
      await navigator.clipboard.writeText(link);
      setSay('Link copied. Paste it to a friend.');
    } catch (e) {
      if ((e as DOMException | null)?.name === 'AbortError') return; // they closed the share sheet
      setSay('Copy the link from the box.'); box.current?.select();
    }
  };
  return (
    <div className="worlds">
      <div className="world-sign">
        <p>Party</p><strong aria-label={[...w.code].join(' ')}>{w.code}</strong>
        <input ref={box} readOnly value={link} aria-label="Link to this party" onFocus={(e) => e.currentTarget.select()} />
        <Btn className="slab small alt" onClick={() => void invite()}>Invite a friend</Btn>
        <p className="world-say" role="status">{say}</p>
      </div>
      <ul className="crew" aria-label="Riders here">
        {Array.from({ length: MAX_RIDERS }, (_, i) => {
          const m = w.members[i];
          return m ? <li key={i}><Portrait kind={m.char} look={m.look} size={104} live /><b>{m.you ? 'You' : i ? 'Friend' : 'Your host'}</b><span>{CHARACTERS[m.char].name}</span>
            <i style={{ background: `repeating-linear-gradient(115deg, ${RIBBONS[m.ribbon].colors.map((c, k) => `${c} ${k * 12}px ${(k + 1) * 12}px`).join(',')})` }} /></li>
            : <li key={i} className="empty"><span>Free seat</span></li>;
        })}
      </ul>
      {w.host ? <fieldset className="crew-place"><legend>Where to?</legend>
        {[null, ...PLACE_IDS].map((id) => <Btn key={id ?? 'top'} aria-pressed={save.crewPlace === id} onClick={() => setSave((s) => ({ ...s, crewPlace: id }))}>{id ? PLACES[id].name : BIG_TOP.name}</Btn>)}
        <p>{(save.crewPlace ? PLACES[save.crewPlace] : BIG_TOP).job}</p>
      </fieldset> : <p className="worlds-note">Next stop: {(w.place ? PLACES[w.place] : BIG_TOP).name}. {(w.place ? PLACES[w.place] : BIG_TOP).job}</p>}
      <div className="world-go">
        {w.host ? <Btn className="slab" disabled={alone} onClick={onStart}>Start the show</Btn> : null}
        <p>{w.host ? (alone ? 'Keep this page open while you wait for a friend.' : `${BILLINGS[save.billing].name} show for ${w.members.length}. The crowd expects more from a full stage.`)
          : w.showing ? 'A show is on. You are in the next one.' : 'You are in. Your host starts the show.'}</p>
        <Btn className="text" onClick={() => party.leave()}>{w.host ? 'Close this party' : 'Leave this party'}</Btn>
      </div>
      {!save.seenTutorial && <p className="worlds-note">New here? You cannot stop. Steer around the animals until you cross your own ribbon, and everything inside is caught. Bumping into anyone costs a hat.</p>}
    </div>
  );
}
