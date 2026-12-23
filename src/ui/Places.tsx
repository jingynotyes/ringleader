import { useEffect, useRef } from 'react';
import { BIG_TOP, HATS, PLACES, PLACE_IDS, PLACE_NIGHTS } from '../content';
import type { HatId, PlaceId } from '../types';
import { bestScore, type Save } from '../meta/save';
import { drawBigTop, drawPostcard } from '../art/index';
import { Btn, Hat, fmt } from './bits';

/** The hat for finishing each world. It comes with the feat; see HATS in content.ts. */
const HAT: Record<PlaceId, HatId> = { harbour: 'captain', lake: 'bobble', garden: 'pumpkin' };
const W = 640, H = 300;
const printed = new Map<PlaceId | null, HTMLCanvasElement>();
/** Each view takes a moment to paint, so it is kept. */
function postcard(place: PlaceId | null) {
  let cv = printed.get(place);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d')!;
    try { if (place) drawPostcard(c, place, W, H); else drawBigTop(c, W, H); } catch (e) { console.error(e); }
    printed.set(place, cv);
  }
  return cv;
}
function View({ place }: { place: PlaceId | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // one at a time, after the panel is up
    const t = setTimeout(() => ref.current?.getContext('2d')!.drawImage(postcard(place), 0, 0), 30 + 40 * (place ? PLACE_IDS.indexOf(place) + 1 : 0));
    return () => clearTimeout(t);
  }, [place]);
  return <canvas ref={ref} width={W} height={H} aria-hidden="true" />;
}

export function Places({ save, onVisit, unfinished }: { save: Save; onVisit: (p: PlaceId | null) => void; unfinished: boolean }) {
  return (
    <div className="places">
      <p className="lede">Every world has its own job to do. Tickets, hats and held items work in all of them.{unfinished && ' Starting one gives up the show you have not finished.'}</p>
      <ul>
        {[...PLACE_IDS, null].map((id) => {
          const d = id ? PLACES[id] : BIG_TOP, rec = id && save.places[id], best = id ? rec?.score ?? 0 : bestScore(save);
          return <li key={id ?? 'top'}>
            <div className="place-view"><View place={id} />{rec && rec.won && <span className="stamp big">Finished</span>}</div>
            <div className="place-text">
              <h3>{d.name}</h3>
              <p>{d.job}</p>
              <div className="place-go">
                <Btn className="slab small" onClick={() => onVisit(id)} aria-label={`Play ${d.name}`}>Play</Btn>
                {id && !rec?.won ? <p className="place-prize"><Hat hat={HAT[id]} size={40} />{rec ? <>Best <b>{fmt(best)}</b>, night {rec.night} of {PLACE_NIGHTS}</> : <>Finish it to win the {HATS[HAT[id]].name}</>}</p>
                  : <p>{best > 0 ? <>Best <b>{fmt(best)}</b></> : 'Not played yet'}</p>}
              </div>
            </div>
          </li>;
        })}
      </ul>
    </div>
  );
}
