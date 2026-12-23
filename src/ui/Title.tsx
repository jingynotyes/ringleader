import { useRef, useState } from 'react';
import { BILLINGS, CHARACTERS, CRATE_PRICE, PLACE_IDS } from '../content';
import { crateEmpty } from '../meta/crate';
import { bestScore, knock, type Save } from '../meta/save';
import type { RunSave } from '../types';
import { dailyFor, dateKey } from '../meta/daily';
import { audio } from '../audio/audio';
import { hasBoard } from '../meta/board';
import { useWorld } from '../net/party';
import { Btn, Emblem, Lockup, Ticket, fmt } from './bits';

export type PanelId = 'daily' | 'places' | 'board' | 'worlds' | 'dressing' | 'inventory' | 'collection' | 'stats' | 'how' | 'settings';
const KNOCKS: Record<number, string> = { 3: 'We are closed.', 6: 'Still closed.', 9: 'Please stop.', 11: 'I will count to thirteen.' };

export function Title({ save, hidden, onPlay, kept, onContinue, open }: { save: Save; hidden: boolean; onPlay: () => void; kept: RunSave | null; onContinue: () => void; open: (p: PanelId) => void }) {
  const [say, setSay] = useState('');
  const [bop, setBop] = useState(0);
  const timer = useRef(0);
  const world = useWorld();
  const best = bestScore(save);
  const today = save.daily[dateKey()];
  const onKnock = () => {
    const won = knock();
    const n = save.life.knocks + 1;
    audio.play(won ? 'unlock' : 'honk');
    setBop((b) => b + 1);
    const line = won ? `${won.name}. Have 13 tickets and go away.` : n < 13 ? KNOCKS[n] : '';
    if (line) { setSay(line); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSay(''), won ? 5000 : 1800); }
  };
  return (
    <main className="title" inert={hidden}>
      <h1 className="title-name"><span className="sr">Ringleader</span><Lockup words={['RING', 'LEADER']} /></h1>
      <div className="title-crest">
        <button type="button" key={bop} className={`emblem${bop ? ' bop' : ''}`} onClick={onKnock} aria-label="The circus emblem"><Emblem size={96} live /></button>
        <p role="status">{say || 'The animals are out. You cannot stop.'}</p>
      </div>
      <div className="title-foot">
        <div className="title-go">
          <Btn className="play" onClick={onPlay}><span>Play</span></Btn>
          {kept && <Btn className="slab alt small carry" onClick={onContinue}>Continue {kept.cfg.place ? 'night' : 'act'} {kept.stage === 'draft' ? kept.act + 1 : kept.act}</Btn>}
          <p className="title-as">
            {CHARACTERS[save.char].name}, {BILLINGS[save.billing].name.toLowerCase()} show
            <br />{best > 0 ? <>Best score <b>{fmt(best)}</b></> : 'No experience necessary'}
          </p>
        </div>
        <nav className="title-nav" aria-label="Menu">
          <Btn className="line" onClick={() => open('daily')}>Daily show{!today && <em>{CHARACTERS[dailyFor().char].name}</em>}</Btn>
          <Btn className="line" onClick={() => open('places')}>Worlds{!PLACE_IDS.some((p) => save.places[p]) && <em>New</em>}</Btn>
          {hasBoard && <Btn className="line" onClick={() => open('board')}>Leaderboard</Btn>}
          <Btn className="line" onClick={() => open('worlds')}>Play with friends{world.status === 'lobby' && <em>{world.code}, {world.members.length} here</em>}</Btn>
          <Btn className="line" onClick={() => open('dressing')}>Dressing room{save.tickets > 0 && <Ticket n={save.tickets} />}</Btn>
          <Btn className="line" onClick={() => open('inventory')}>Held items{save.tickets >= CRATE_PRICE && !crateEmpty(save) && <em>Crate ready</em>}</Btn>
          <Btn className="line" onClick={() => open('collection')}>Collection</Btn>
          <Btn className="line" onClick={() => open('stats')}>Stats</Btn>
          <Btn className="line" onClick={() => open('how')}>How to play</Btn>
          <Btn className="line" onClick={() => open('settings')}>Settings</Btn>
        </nav>
      </div>
    </main>
  );
}
