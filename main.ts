// Hearth Ledger — the hand-in program for make.fun's "best household budget site" bounty.
//
// This file is the entrypoint, not the site. It takes the finished static site in
// app/ beside this file, plus the screenshots in screenshots/, and lays them out in
// the directory the grader reads: /output inside the grading container, or the
// directory named by MAKEFUN_OUTPUT_DIR when run locally:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It also writes output/dossier.json with the vendored make.fun library — the summary
// the judge reads (the screenshots, the files the first load needs, and the site's
// source). The vendored library is left untouched: the scorer requires dossier.json
// to be byte for byte what its own copy of that library writes.
//
// Nothing here fetches anything, installs anything, or needs the network. Node 22
// standard library only.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

// The repository root is the directory this file lives in.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function abort(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    total += entry.isDirectory() ? countFiles(full) : 1;
  }
  return total;
}

// --- Sanity checks: a hand-in with no site or no screenshots is not worth sending.
const appDir = join(repoRoot, 'app');
if (!existsSync(join(appDir, 'index.html'))) {
  abort('app/index.html is missing — the site has nothing to open');
}
const shotsDir = join(repoRoot, 'screenshots');
const shotFiles = existsSync(shotsDir)
  ? readdirSync(shotsDir).filter((f) => statSync(join(shotsDir, f)).isFile())
  : [];
if (shotFiles.length === 0) {
  abort('screenshots/ is empty — the judge needs screenshots of the site running');
}
// The scorer refuses a screenshot over 256 KiB; catch that here with a readable
// message instead of letting the dossier builder throw its own error.
for (const shot of shotFiles) {
  const bytes = statSync(join(shotsDir, shot)).size;
  if (bytes > 262144) abort(`screenshots/${shot} is ${bytes} bytes — over the 256 KiB cap, shrink it first`);
}

// --- Lay out the output directory.
mkdirSync(outputDir, { recursive: true });
cpSync(appDir, join(outputDir, 'app'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

// --- The dossier: the caps are the scorer's own (reference/gate.json). Only
// text_max_bytes shapes the bytes; the others refuse an entry the scorer would
// refuse anyway (more than 4 screenshots, or one over 256 KiB; more than 993
// files and directories in app/, or 16 MiB of app files).
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(`main.ts: wrote ${outputDir}`);
console.log(`  app files: ${countFiles(join(outputDir, 'app'))}`);
console.log(`  screenshots: ${readdirSync(join(outputDir, 'screenshots')).length}`);
console.log(`  dossier.json: ${statSync(join(outputDir, 'dossier.json')).size} bytes`);
