import { createRoot } from 'react-dom/client';
import '@fontsource/ultra/latin-400.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './styles/base.css';
import './styles/title.css';
import './styles/panels.css';
import './styles/play.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<App />);
