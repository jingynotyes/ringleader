import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** The single file travels alone: carry the small favicon inside it and drop links to files it won't have. */
const loneHead = (): Plugin => ({
  name: 'lone-head',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html
      .replace(/<link rel="(?:apple-touch-icon|manifest)"[^>]*>\n/g, '')
      .replace(/<link rel="icon"[^>]*favicon-96[^>]*>\n/, '')
      .replace('/favicon-32.png', `data:image/png;base64,${readFileSync('public/favicon-32.png', 'base64')}`),
  },
});

/** The iPhone app draws behind the notch, and has no use for link previews or browser icons. */
const appHead = (): Plugin => ({
  name: 'app-head',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html
      .replace('user-scalable=no', 'user-scalable=no, viewport-fit=cover')
      .replace(/<link rel="(?:canonical|icon|apple-touch-icon|manifest)"[^>]*>\n/g, '')
      .replace(/<meta (?:property="og:|name="twitter:|name="claude:)[^>]*>\n/g, ''),
  },
});

// `vite build --mode app` makes the copy that goes inside the iPhone app (`npm run app`).
// `vite build --mode single` inlines everything into one shareable HTML file.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [loneHead(), viteSingleFile()] : []), ...(mode === 'app' ? [appHead()] : [])],
  publicDir: mode === 'single' || mode === 'app' ? false : 'public',
  build: { outDir: mode === 'single' ? 'dist-single' : mode === 'app' ? 'dist-app' : 'dist' },
}));
