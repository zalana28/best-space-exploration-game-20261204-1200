// Starlight Survey — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into /output (or
// $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with the vendored make.fun library, so the sealed scorer can check it.
// Deterministic: the same repository always produces the same bytes —
// plain copies, no timestamps, no random data anywhere in the output.

import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for a game entry: text budget for the dossier, at most
// 4 screenshots of 256 KiB, game/ within 993 entries and 48 MiB, paths within
// 1000 bytes. A refusal here is the same refusal the gate would give.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const shotCount = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(
    `main.ts: wrote ${outDir}/ — game/ + ${shotCount} screenshot(s) + dossier.json (${dossier.length} bytes)`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(outDir, err));
  process.exitCode = 1;
}

// ---- refusal reporting -----------------------------------------------------
// buildDossier stops at its first refusal; this walks the same trees and lists
// every one, so a local run shows the whole picture before submission.

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readDir(path: string, shown: string, found: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function checkGameTree(out: string, found: string[]): void {
  const tree = join(out, 'game');
  if (!isDir(tree)) {
    found.push('dossier: game/ is missing or not a directory');
    return;
  }
  let entries = 0;
  let totalBytes = 0;
  let indexBytes = -1;
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const dir = rel === '' ? tree : join(tree, rel);
    for (const e of readDir(dir, `game/${rel}`, found)) {
      const relPath = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(relPath) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: game/${relPath} is over ${GAME_PATH_MAX_BYTES} bytes long`);
      }
      entries++;
      const full = join(tree, relPath);
      const st = lstatSync(full);
      if (st.isDirectory()) stack.push(relPath);
      else if (st.isFile()) {
        totalBytes += st.size;
        if (relPath === 'index.html') indexBytes = st.size;
      } else {
        found.push(`dossier: game/${relPath} is a link or special file (game/ holds plain files only)`);
      }
    }
  }
  if (entries > 993) found.push(`dossier cap: game/ has ${entries} entries (max 993)`);
  if (totalBytes > 50331648) found.push(`dossier cap: game/ is ${totalBytes} bytes (max 48 MiB)`);
  if (indexBytes === -1) found.push('dossier: game/index.html is missing');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${indexBytes} bytes (max ${INDEX_HTML_MAX_BYTES})`);
}

function checkScreenshots(out: string, found: string[]): void {
  const shots = join(out, 'screenshots');
  if (!isDir(shots)) {
    found.push('dossier: screenshots/ is missing or not a directory');
    return;
  }
  const names = readDir(shots, 'screenshots/', found)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (names.length === 0) found.push('dossier: screenshots/ holds no image');
  if (names.length > Math.min(CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES)) {
    found.push(`dossier cap: screenshots/ has ${names.length} files (max 4)`);
  }
  const maxBytes = Math.min(CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name} has an invalid name`);
    }
    const full = join(shots, name);
    if (lstatSync(full).size > maxBytes) {
      found.push(`dossier cap: screenshots/${name} is over ${maxBytes} bytes`);
    }
    const head = readFileSync(full).subarray(0, 8);
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
  }
}

function refusalReport(out: string, err: Error): string {
  const found: string[] = [];
  try {
    checkGameTree(out, found);
    checkScreenshots(out, found);
  } catch {
    // A file vanished mid-walk; buildDossier's own words still follow below.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
