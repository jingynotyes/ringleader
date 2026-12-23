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

// `vite build --mode single` inlines everything into one shareable HTML file.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [loneHead(), viteSingleFile()] : [])],
  publicDir: mode === 'single' ? false : 'public',
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
}));
