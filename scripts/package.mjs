import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const releaseDir = resolve(rootDir, 'release');

const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));
const version = pkg.version;

// 1. Build both targets fresh
execFileSync(process.execPath, [resolve(__dirname, 'build.mjs'), '--target=all'], {
  cwd: rootDir,
  stdio: 'inherit',
});

mkdirSync(releaseDir, { recursive: true });

function zipDir(cwd, outFile, inputs = ['.']) {
  if (existsSync(outFile)) rmSync(outFile, { force: true });
  execFileSync('zip', ['-r', '-q', outFile, ...inputs], { cwd, stdio: 'inherit' });
}

const chromeZip = resolve(releaseDir, `midnight-guard-chrome-v${version}.zip`);
const firefoxZip = resolve(releaseDir, `midnight-guard-firefox-v${version}.zip`);
const sourceZip = resolve(releaseDir, `midnight-guard-source-v${version}.zip`);

zipDir(resolve(rootDir, 'dist'), chromeZip);
zipDir(resolve(rootDir, 'dist-firefox'), firefoxZip);
zipDir(rootDir, sourceZip, [
  'manifest.json',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'README.md',
  'PRIVACY.md',
  'assets',
  'scripts',
  'src',
  'tests',
]);

console.log('\nCreated store packages in release/:');
console.log(`  - ${chromeZip}`);
console.log(`  - ${firefoxZip}`);
console.log(`  - ${sourceZip} (for Firefox AMO source review)`);
