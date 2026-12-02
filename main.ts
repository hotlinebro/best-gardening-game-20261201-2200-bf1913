// Sunny Sprout Garden — the program that hands the game in (Node 22,
// standard library only): the game is this directory's game/ folder, plain
// static files a desktop browser loads offline (game/index.html and its ES
// modules, no library and no network request), and the program hands it in.
// It copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast, with a readable reason, when the game itself is missing:
// cpSync would throw a bare ENOENT further down instead.
if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing — nothing to hand in.');
  process.exitCode = 1;
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(
    join(out, 'dossier.json'),
    dossier,
  );
  const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.'));
  console.log(`handed in game/ + ${shots.length} screenshots, dossier.json is ${Buffer.byteLength(dossier)} bytes.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1. The
  // grader keeps a run's output from you, so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): number => v;
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // The tree, walked as buildDossier walks it: every file, directory and link is an entry, and the files' sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // The entries in each directory at the tree's root, at any depth: where a count over the cap comes from.
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        entries += 1;
        under.set(rel === '' ? root : `${root}/${rel}`, (under.get(rel === '' ? root : `${root}/${rel}`) ?? 0) + 1);
        if (pathBytes > maxPathBytes) longPaths.push(path);
        if (e.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (e.isFile()) {
          files.push({ path, bytes: lstatSync(join(treeDir, path)).size });
        } else {
          found.push(`dossier: ${root}/${path} is neither a file nor a directory`);
        }
      }
    }
    if (entries > maxEntries) found.push(`dossier cap: ${root}/ has ${entries} entries, over ${maxEntries}`);
    const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
    if (totalBytes > maxTreeBytes) found.push(`dossier cap: ${root}/ is ${totalBytes} bytes, over ${maxTreeBytes}`);
    for (const path of longPaths) found.push(`dossier cap: ${root}/${path} is over ${maxPathBytes} bytes long`);
    void files;
    void directories;
    void under;
    void n;
  }

  // The screenshots, each checked as buildDossier checks them.
  const shotsDir = join(dir, 'screenshots');
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = listing(shotsDir, 'screenshots/').filter((e) => e.isFile() && !e.name.startsWith('.'));
    const maxShots = caps.screenshots?.max ?? DOSSIER_MAX_IMAGES;
    const maxShotBytes = caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES;
    if (shots.length === 0) found.push('dossier: screenshots/ holds no images');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ holds ${shots.length} images, over ${maxShots}`);
    for (const shot of shots) {
      const shotPath = join(shotsDir, shot.name);
      const size = lstatSync(shotPath).size;
      if (size > maxShotBytes) found.push(`dossier cap: screenshots/${shot.name} is ${size} bytes, over ${maxShotBytes}`);
      const fd = openSync(shotPath, 'r');
      const head = Buffer.alloc(8);
      readSync(fd, head, 0, 8, 0);
      closeSync(fd);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`dossier: screenshots/${shot.name} is neither a PNG nor a JPEG`);
    }
  }

  // The dossier itself: what buildDossier would have written, and its cap.
  try {
    const dossier = buildDossier(dir, caps);
    if (Buffer.byteLength(dossier) > DOSSIER_MAX_BYTES) found.push(`dossier cap: dossier.json is over ${DOSSIER_MAX_BYTES} bytes`);
  } catch (err) {
    if (err instanceof DossierError) found.push(`dossier: ${err.message}`);
    else throw err;
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  if (lines.length === 0) lines.push(`dossier: ${err.message}`);
  return lines.join('\n');
}
