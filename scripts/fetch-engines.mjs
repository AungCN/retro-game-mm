#!/usr/bin/env node
// Optional: fetches the Stockfish 19 "lite single-threaded" chess engine (GPL-3.0) for the Chess "Expert" level.
// The npm tarball (≈161 MB, every engine flavour) is verified against the registry's sha512 integrity, extracted into a
// fresh temporary directory, and only three files are copied, each checked against a pinned SHA-256:
//   stockfish-19-lite-single.js (loader, 28 KB), stockfish-19-lite-single.wasm (1.8 MB), Copying.txt (GPL-3.0 text).
// The single-threaded build needs no SharedArrayBuffer; it runs in a dedicated Worker under the /engines/ CSP.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PKG = {
  name: 'stockfish',
  version: '19.0.2',
  url: 'https://registry.npmjs.org/stockfish/-/stockfish-19.0.2.tgz',
  integrity: 'sha512-07S8KS41u7LbhlI3cgdl//zeJtBk9/ul3Q2FId9gWXNRXCoNn3D+iURp8DxYDEZtXhrx8lk6MeZR/jg46/eKIA==',
};
const FILES = {
  'package/bin/stockfish-19-lite-single.js': ['stockfish-19-lite-single.js', '2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c'],
  'package/bin/stockfish-19-lite-single.wasm': ['stockfish-19-lite-single.wasm', 'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de'],
  'package/Copying.txt': ['COPYING-Stockfish.txt', '0b383d5a63da644f628d99c33976ea6487ed89aaa59f0b3257992deac1171e6b'],
};

// GPL-3.0 §6(d): clear directions to the Corresponding Source, pinned to exact commits (owner decision DEC-005: link upstream).
const SOURCE = {
  port: 'https://github.com/nmrugg/stockfish.js/tree/6ab3d63f7fe06d609b113f1caff2eac039542843', // "Publish 19.0.2"
  engine: 'https://github.com/official-stockfish/Stockfish/tree/sf_19', // tag sf_19 = edb0d9db6731067ec50ce619ff372b463bc4dd5d
};

const root = new URL('..', import.meta.url).pathname;
const dest = join(root, 'public', 'engines', 'stockfish');
const work = mkdtempSync(join(tmpdir(), 'retro-arcade-engine-'));
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function writeNotice() {
  writeFileSync(
    join(dest, 'NOTICE.txt'),
    [
      'Stockfish 19 (lite NNUE, single-threaded WebAssembly build by stockfish.js / Nathan Rugg).',
      'Licence: GNU GPL-3.0 (COPYING-Stockfish.txt). Study/research build of Retro Arcade; not for commercial use.',
      '',
      'Corresponding Source for these files:',
      `  WASM port, exact commit published as npm ${PKG.name}@${PKG.version}: ${SOURCE.port}`,
      `  Upstream engine, Stockfish 19 (tag sf_19): ${SOURCE.engine}`,
      `  npm package: ${PKG.url}`,
      `  integrity ${PKG.integrity}`,
      '',
      'Files are unmodified and pinned by SHA-256 in scripts/fetch-engines.mjs of the Retro Arcade repository.',
      '',
    ].join('\n'),
  );
  console.log('✓ NOTICE.txt');
}

const alreadyVerified = Object.values(FILES).every(([name, expected]) => {
  const f = join(dest, name);
  return existsSync(f) && sha256(readFileSync(f)) === expected;
});

try {
  if (alreadyVerified && !process.argv.includes('--force')) {
    console.log('Engine files already present and match their pinned SHA-256; skipping download (use --force to refetch).');
    writeNotice();
    rmSync(work, { recursive: true, force: true }); // process.exit skips the finally block
    process.exit(0);
  }
  console.log(`Downloading ${PKG.name}@${PKG.version} (≈161 MB, verified before use)…`);
  const res = await fetch(PKG.url, { redirect: 'error' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const actual = 'sha512-' + createHash('sha512').update(buf).digest('base64');
  if (actual !== PKG.integrity) throw new Error(`integrity mismatch\n expected ${PKG.integrity}\n actual   ${actual}`);
  console.log('✓ tarball integrity verified');
  const tgz = join(work, 'pkg.tgz');
  writeFileSync(tgz, buf);
  const listing = execFileSync('tar', ['-tzf', tgz], { encoding: 'utf8' }).split('\n').filter(Boolean);
  for (const e of listing) if (e.startsWith('/') || e.split('/').includes('..')) throw new Error(`unsafe path in tarball: ${e}`);
  execFileSync('tar', ['-xzf', tgz, '-C', work, ...Object.keys(FILES)]);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const [src, [name, expected]] of Object.entries(FILES)) {
    const data = readFileSync(join(work, src));
    if (sha256(data) !== expected) throw new Error(`${src}: SHA-256 mismatch`);
    copyFileSync(join(work, src), join(dest, name));
    console.log(`✓ ${name}`);
  }
  writeNotice();
} finally {
  rmSync(work, { recursive: true, force: true });
}
