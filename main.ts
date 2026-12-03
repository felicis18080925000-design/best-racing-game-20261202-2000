// Sunline GP hand-in program (Node 22, standard library only).
//
// The game itself is game/: plain static files (index.html, style.css, src/*.js ES modules and
// three.js vendored as game/vendor/three.module.min.js) that a desktop browser plays offline.
// This program copies game/ and screenshots/ next to it into the output directory and writes
// dossier.json there with the kit's buildDossier, unchanged in vendor/makefun-game.ts.
//
// The grader runs it with /output writable; locally MAKEFUN_OUTPUT_DIR stands in:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts --port 8137` and open http://localhost:8137.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps for this bounty: 160 KiB of source text, 4 screenshots of 256 KiB, 993 game entries in 48 MiB. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shots = join(repoDir, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
}

/** A short list of what is in screenshots/, printed when the dossier is refused, to help find the cause. */
function describeScreenshots(): string {
  const dir = join(outputDir, 'screenshots');
  if (!existsSync(dir)) return 'screenshots/ is missing';
  return readdirSync(dir)
    .map((name) => `${name} (${statSync(join(dir, name)).size} bytes)`)
    .join(', ');
}

copyEntry();
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(`main.ts: screenshots: ${describeScreenshots()}`);
  process.exitCode = 1;
}
