#!/usr/bin/env node
/**
 * Build Hive Tool into ONE self-contained file: dist/hive-tool.html.
 * No server, no network: double-click it to open it in a browser.
 *
 *   npm run build
 *
 * The order of FILES matters: the core first, then the projects, then the interface.
 * The first project listed is the one a new visitor sees first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [
  'src/core/base.js',
  'projects/shared.js',
  'projects/beehive.js',
  'projects/beekeeper.js',
  'src/core/lint.js',
  'src/core/ranking.js',
  'src/core/compose.js',
  'src/ui/kit.js',
  'src/ui/app.js',
  'src/ui/tour.js',
  'src/ui/tool-overview.js',
  'src/ui/tool-steps.js',
  'src/ui/tool-check.js',
  'src/ui/tool-issues.js',
  'src/ui/tool-rubric.js',
  'src/ui/tool-fit.js',
  'src/ui/tool-ranking.js',
  'src/ui/tool-tags.js',
  'src/ui/tool-files.js'
];
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const js = FILES.map((f) => `/* ---- ${f} ---- */\n${read(f)}`).join('\n').replace(/<\/script/gi, '<\\/script');
const css = read('src/styles.css');
const icon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M24 3.2 42.1 13.6v20.8L24 44.8 5.9 34.4V13.6z" fill="#F59E0B" fill-opacity=".25" stroke="#F59E0B" stroke-width="3"/><path d="M14.2 33.8 30.6 17.4" stroke="#F59E0B" stroke-width="5.6"/><path d="M30.6 17.4c2.5-2.5 6.3-1.7 6.9 1.2.4 1.8-.7 3.4-2.4 3.8" stroke="#F59E0B" stroke-width="3.2"/></svg>');

let html = read('src/index.html');
for (const [mark, value] of [['/*@CSS@*/', css], ['/*@JS@*/', js], ['/*@ICON@*/', icon]]) {
  if (html.split(mark).length !== 2) throw new Error(`${mark} must appear once in src/index.html`);
  html = html.replace(mark, () => value);
}
const out = path.join(ROOT, 'dist', 'hive-tool.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`wrote dist/hive-tool.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);

/* The Claude artifact version: artifacts can't play videos from other sites, so the walkthrough
   becomes a link. Not kept in the repository (see .gitignore). */
const video = /<video controls preload="metadata"[\s\S]*?<\/video>/;
if (!video.test(html)) throw new Error('the walkthrough video markup was not found');
const claude = html.replace(video, '<a class="btn pri" href="https://jp-999.github.io/hive-tool/assets/hive-tool-walkthrough.mp4" target="_blank" rel="noopener noreferrer">${UI.icon(\'play\', 16)} Watch the walkthrough video</a>');
fs.writeFileSync(path.join(ROOT, 'dist', 'hive-tool-claude.html'), claude);
console.log('wrote dist/hive-tool-claude.html');
