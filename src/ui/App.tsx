import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Engine } from '../engine/engine';
import { audio } from '../audio/audio';
import type { DraftOption, EngineApi, EngineEvent, Phase, PlaceId, RunConfig, RunSave, RunSummary, Settings } from '../types';
import { applyRun, getSave, loadRun, saveRun, setSave, unlockedProps, useSave, type RunResult } from '../meta/save';
import { carried } from '../meta/crate';
import { dailyConfig, dailyFor } from '../meta/daily';
import { clearInvite, readInvite, readWorld } from '../meta/share';
import { party, useWorld } from '../net/party';
import { Title, type PanelId } from './Title';
import { Panel } from './Panel';
import { Hud } from './Hud';
import { Draft } from './Draft';
import { PauseMenu, Victory } from './Overlays';
import { EndScreen } from './End';
import { calm } from './bits';

/** R starts the run over, unless the player has given R to something else. */
const restartKeyFree = (s: Settings) => !Object.values(s.bindings).includes('KeyR');

declare global { interface Window { __ringleader?: { engine: EngineApi } } }

export function App() {
  const save = useSave();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<EngineApi | null>(null);
  const [phase, setPhase] = useState<Phase>('attract');
  const [draft, setDraft] = useState<{ options: DraftOption[]; rerolls: number; deal: number } | null>(null);
  const [victory, setVictory] = useState(false);
  const [end, setEnd] = useState<{ summary: RunSummary; result: RunResult } | null>(null);
  const [invite, setInvite] = useState(readInvite);
  const [panel, setPanel] = useState<PanelId | null>(invite ? 'daily' : readWorld() ? 'worlds' : null);
  const world = useWorld();
  const company = world.showing ? (world.host ? 'host' : 'guest') : null;
  const [kept, setKept] = useState<RunSave | null>(loadRun);
  const lastCfg = useRef<RunConfig | null>(null);
  // Listeners registered once read the latest state from here.
  const live = useRef({ phase, panel, victory, end });
  useLayoutEffect(() => { live.current = { phase, panel, victory, end }; });

  /** Clear the menus away: a show is starting. */
  const curtain = useCallback((cfg: RunConfig) => {
    audio.unlock();
    lastCfg.current = cfg;
    setEnd(null); setVictory(false); setDraft(null); setPanel(null);
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, []);
  const begin = useCallback((cfg: RunConfig) => {
    const e = window.__ringleader?.engine;
    if (!e) return;
    party.leave(); // a show of your own
    curtain(cfg);
    saveRun(null); setKept(null);
    e.startRun(cfg);
    if (cfg.tutorial) setSave((s) => ({ ...s, seenTutorial: true }));
  }, [curtain]);
  const visit = useCallback((place: PlaceId | null) => {
    const s = getSave();
    begin({ ...(place && { place }), char: s.char, ribbon: s.ribbon, look: s.look, billing: s.billing, pool: unlockedProps(s), seed: (Math.random() * 2 ** 32) >>> 0, daily: null, mutators: [], startProps: [], held: carried(s), tutorial: !place && !s.seenTutorial });
  }, [begin]);
  const play = useCallback(() => visit(null), [visit]);
  const carryOn = useCallback(() => {
    const e = window.__ringleader?.engine, run = loadRun();
    if (!e || !run) { setKept(null); return; }
    party.leave();
    // They may have changed in the dressing room since.
    run.cfg = { ...run.cfg, ribbon: getSave().ribbon, look: getSave().look };
    curtain(run.cfg);
    e.resumeRun(run);
  }, [curtain]);
  const playDaily = useCallback(() => begin(dailyConfig(dailyFor(), getSave())), [begin]);
  const toMenu = useCallback(() => {
    const w = party.get(), back = !w.showing && w.status === 'lobby' && !!live.current.end?.summary.party;
    setEnd(null); setVictory(false); setDraft(null); setPanel(back ? 'worlds' : null);
    if (w.showing) party.leave();
    window.__ringleader?.engine.quit();
  }, []);
  const replay = useCallback(() => {
    const w = party.get();
    if (w.showing || (live.current.end?.summary.party && w.status === 'lobby')) {
      // only the host starts shows, and for everyone
      if (w.host && w.members.length > 1) party.start(); else if (w.host) toMenu();
      return;
    }
    // The daily keeps its seed on retry. Anything else gets a new shuffle and any fresh unlocks.
    if (lastCfg.current?.daily) begin({ ...lastCfg.current, ribbon: getSave().ribbon, look: getSave().look }); else visit(lastCfg.current?.place ?? null);
  }, [begin, visit, toMenu]);

  // Keyboard. Registered before the engine exists so that one Escape press cannot both pause and resume.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { phase: p, panel: pan, victory: vic, end: over } = live.current;
      const el = document.activeElement as HTMLElement | null;
      const onControl = !!el && /^(BUTTON|INPUT|SELECT|A)$/.test(el.tagName);
      const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      const chord = e.ctrlKey || e.metaKey || e.altKey; // Ctrl+R reloads the page, it must not restart the run
      const restart = e.code === 'KeyR' && !e.repeat && !chord && restartKeyFree(getSave().settings);
      if (p === 'playing' && !vic && !over) {
        if (restart) { eat(); replay(); return; }
        // A focused button must never swallow the dash key.
        if (onControl) { el.blur(); e.preventDefault(); }
        return;
      }
      if (e.repeat || chord || document.querySelector('[data-capturing]')) return;
      if (pan) { if (e.code === 'Escape') { eat(); audio.play('click'); setPanel(null); } return; }
      if (over) {
        if (el?.tagName === 'TEXTAREA') return; // copying a score by hand
        if (e.code === 'KeyR' || (e.code === 'Enter' && !onControl)) { eat(); replay(); }
        else if (e.code === 'Escape') { eat(); toMenu(); }
      } else if (p === 'paused' && !vic) {
        if (e.code === 'Escape' || e.code === getSave().settings.bindings.pause) { eat(); window.__ringleader?.engine.resume(); }
        else if (restart) { eat(); replay(); }
      } else if (p === 'attract' && e.code === 'Enter' && !onControl) { eat(); play(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [play, replay, toMenu]);

  useEffect(() => {
    const e: EngineApi = new Engine(canvas.current!, getSave().settings);
    window.__ringleader = { engine: e };
    const s = getSave().settings;
    audio.setVolumes(s.music, s.sfx);
    let deal = 0;
    const off = e.on((ev: EngineEvent) => {
      if (ev.type === 'phase') {
        setPhase(ev.phase);
        if (ev.phase === 'attract' && party.get().showing) party.leave(); // the show broke down here
        if (ev.phase === 'attract') { audio.music('menu'); setKept(loadRun()); }
        else if (ev.phase === 'draft') audio.music('draft');
        else if (ev.phase === 'dying') audio.music('none');
        else if (ev.phase === 'over') audio.music('menu');
        if (ev.phase !== 'draft') setDraft(null);
      } else if (ev.type === 'draft') { setVictory(false); setDraft({ options: ev.options, rerolls: ev.rerolls, deal: ++deal }); }
      else if (ev.type === 'victory') setVictory(true);
      else if (ev.type === 'checkpoint') saveRun(ev.run);
      else if (ev.type === 'runEnd') {
        if (!ev.summary.party) { saveRun(null); setKept(null); }
        party.ended();
        const result = applyRun(getSave(), ev.summary);
        setSave(result.save);
        setVictory(false);
        setEnd({ summary: ev.summary, result });
      }
    });
    setPhase(e.phase);
    setEngine(e);
    const wake = () => {
      audio.unlock();
      if (e.phase === 'attract') audio.music('menu');
      removeEventListener('pointerdown', wake); removeEventListener('keydown', wake);
    };
    addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    const title = document.title;
    const vis = () => { document.title = document.hidden ? 'The bears are loose' : title; };
    document.addEventListener('visibilitychange', vis);
    return () => { off(); e.destroy(); vis(); document.removeEventListener('visibilitychange', vis); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); };
  }, []);

  useEffect(() => { if (phase !== 'attract' || engine) audio.duck(phase === 'paused' && !victory); }, [phase, victory, engine]);

  // settings can erase or replace the career, so look again when a panel closes
  useEffect(() => { if (!panel) { setKept(loadRun()); setInvite(null); } }, [panel]);
  useEffect(() => {
    party.onShow = curtain;
    party.onLost = () => { setEnd(null); setVictory(false); setDraft(null); setPanel('worlds'); window.__ringleader?.engine.quit(); };
    const code = readWorld();
    if (code) void party.join(code);
    clearInvite();
  }, [curtain]);
  useEffect(() => { party.refresh(); }, [save.char, save.ribbon, save.look, save.held, save.items, save.crewPlace]);

  const onSettings = useCallback((next: Settings) => {
    setSave((s) => ({ ...s, settings: next }));
    window.__ringleader?.engine.applySettings(next);
    audio.setVolumes(next.music, next.sfx);
  }, []);

  const still = useMemo(calm, [save.settings.reducedFx]);
  const menu = phase === 'attract' && !end;
  return (
    <div className={`app${still ? ' still' : ''}`}>
      <canvas ref={canvas} className="stage" aria-label="The circus ring" />
      {engine && menu && <Title save={save} hidden={!!panel} onPlay={play} kept={kept} onContinue={carryOn} open={setPanel} />}
      {engine && !menu && !end && <Hud engine={engine} quiet={phase === 'draft' || victory} held={phase === 'paused'} />}
      {engine && phase === 'draft' && draft && <Draft key={draft.deal} {...draft} bag={engine.hud.props} onPick={(id) => engine.pickProp(id)} company={!!company} onReroll={() => engine.reroll()} />}
      {engine && phase === 'paused' && !victory && !end && <PauseMenu hidden={!!panel} company={company} restartKey={restartKeyFree(save.settings)} onResume={() => engine.resume()} onRestart={replay} onSettings={() => setPanel('settings')} onQuit={toMenu} />}
      {engine && victory && !end && <Victory score={engine.hud.score} place={engine.hud.place} waiting={company === 'guest'} onChoose={(go) => { setVictory(false); engine.encore(go); }} />}
      {end && <EndScreen {...end} result={{ ...end.result, save }} hidden={!!panel} company={end.summary.party && world.status === 'lobby' ? (world.host ? 'host' : 'guest') : null} onReplay={replay} onMenu={toMenu} onBoard={() => setPanel('board')} />}
      {panel && <Panel id={panel} save={save} onClose={() => setPanel(null)} onSettings={onSettings} onDaily={playDaily} onStartWorld={() => party.start()} onVisit={visit} unfinished={!!kept} dailyNote={invite?.note} board={end && !end.summary.daily ? 'all' : 'daily'} />}
    </div>
  );
}
