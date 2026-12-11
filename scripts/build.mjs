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
  'src/ui/art.js',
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

/* The walkthrough video's poster goes into the page itself, so the single file shows it too. */
const poster = 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'hive-tool-poster.webp')).toString('base64');
let js = FILES.map((f) => `/* ---- ${f} ---- */\n${read(f)}`).join('\n').replace(/<\/script/gi, '<\\/script');
if (js.split("'@POSTER@'").length !== 2) throw new Error("'@POSTER@' must appear once in the scripts");
js = js.replace("'@POSTER@'", () => JSON.stringify(poster));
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

/* The Claude artifact version, in dist/claude/: artifacts can't play videos from other sites, so the
   artifact carries its own copy of the walkthrough and plays that. The copy is the smaller one in
   dist/media-claude/ when it is there (see the README), else the one in assets/. Not kept in the
   repository (see .gitignore). */
const VIDEO = /\/\*@VIDEO@\*\/\[[^\]]*\]/;
if (!VIDEO.test(html)) throw new Error('the walkthrough video sources (/*@VIDEO@*/) were not found');
const claude = html.replace(VIDEO, "['assets/hive-tool-walkthrough.mp4']");
const cdir = path.join(ROOT, 'dist', 'claude');
fs.rmSync(cdir, { recursive: true, force: true });
fs.mkdirSync(path.join(cdir, 'assets'), { recursive: true });
fs.writeFileSync(path.join(cdir, 'index.html'), claude);
const small = path.join(ROOT, 'dist', 'media-claude', 'hive-tool-walkthrough.mp4');
const vsrc = fs.existsSync(small) ? small : path.join(ROOT, 'assets', 'hive-tool-walkthrough.mp4');
fs.copyFileSync(vsrc, path.join(cdir, 'assets', 'hive-tool-walkthrough.mp4'));
console.log(`wrote dist/claude/ (index.html and the walkthrough, ${(fs.statSync(vsrc).size / 1048576).toFixed(1)} MB${fs.existsSync(small) ? ', the smaller copy' : ''})`);
