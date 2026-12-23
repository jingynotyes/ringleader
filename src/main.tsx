import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ultra/latin-400.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './styles/base.css';
import './styles/title.css';
import './styles/panels.css';
import './styles/inventory.css';
import './styles/play.css';
import './styles/worlds.css';
import './styles/places.css';
import './styles/board.css';
import { App } from './ui/App';

/** If the interface itself falls over, say so and offer a way back. Progress is already on disk. */
class SafetyNet extends Component<{ children: ReactNode }, { down: boolean }> {
  state = { down: false };
  static getDerivedStateFromError() { return { down: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    if (!this.state.down) return this.props.children;
    return <div className="crash"><h1>The tent fell down</h1><p>Your progress is safe. So is your last act.</p><button type="button" className="btn slab" onClick={() => location.reload()}>Put it back up</button></div>;
  }
}

createRoot(document.getElementById('root')!).render(<SafetyNet><App /></SafetyNet>);
