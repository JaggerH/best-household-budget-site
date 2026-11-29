// Hearth Ledger — the hand-in program for make.fun's "best household budget site" bounty.
//
// This file is the entrypoint, not the site. It gathers the finished static site
// in app/ and the screenshots in screenshots/ and lays them out in the folder
// the grader reads: /output inside the grading container, or whatever directory
// MAKEFUN_OUTPUT_DIR names when the hand-in is run locally:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It also writes output/dossier.json with the vendored make.fun library — the
// summary the judge reads (the screenshots, the files the first load needs, and
// the site's source). The vendored library is left untouched: the scorer needs
// dossier.json to be byte for byte what its own copy of that library writes.
//
// Nothing here fetches anything, installs anything, or touches the network.
// Node 22 standard library only.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

// Where the repository lives, and where the hand-in goes.
const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function die(message: string): never {
  console.error(`hand-in: ${message}`);
  process.exit(1);
}

function treeCount(dir: string): number {
  let found = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    found += entry.isDirectory() ? treeCount(join(dir, entry.name)) : 1;
  }
  return found;
}

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => statSync(join(dir, name)).isFile());
}

// A screenshot has to be a picture, not a misplaced text file: JPEG starts
// FF D8 FF and PNG starts 89 50 4E 47.
function assertImageFile(path: string): void {
  const head = readFileSync(path).subarray(0, 4);
  const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  if (!jpeg && !png) die(`${path} is not a JPEG or PNG image — the judge cannot show it`);
}

// --- Refuse a hand-in that is missing its site or its screenshots.
const siteDir = join(rootDir, 'app');
if (!existsSync(join(siteDir, 'index.html'))) {
  die('app/index.html is missing — the site has nothing to open');
}
const shotsDir = join(rootDir, 'screenshots');
const shotNames = listFiles(shotsDir);
if (shotNames.length === 0) {
  die('screenshots/ is empty — the judge needs to see the site running');
}
// The scorer refuses any screenshot over 256 KiB, so measure them here and say
// which one is too big, instead of letting the dossier builder fail opaquely.
for (const name of shotNames) {
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > 262144) die(`screenshots/${name} is ${bytes} bytes — over the 256 KiB cap, shrink it first`);
  assertImageFile(join(shotsDir, name));
}

// --- Stage the output directory.
mkdirSync(outDir, { recursive: true });
cpSync(siteDir, join(outDir, 'app'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

// --- The dossier. The caps are the scorer's own (reference/gate.json): only
// text_max_bytes changes the bytes written; the rest refuse an entry the scorer
// would refuse anyway (over 4 screenshots, one over 256 KiB, over 993 files
// and directories in app/, or over 16 MiB of app files).
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`hand-in: wrote ${outDir}`);
console.log(`  app files: ${treeCount(join(outDir, 'app'))}`);
console.log(`  screenshots: ${shotNames.length} (${shotNames.map((n) => `${n} ${Math.round(statSync(join(shotsDir, n)).size / 1024)} KiB`).join(', ')})`);
console.log(`  dossier.json: ${statSync(join(outDir, 'dossier.json')).size} bytes`);
