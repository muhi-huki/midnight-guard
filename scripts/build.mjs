import { build, context } from 'esbuild';
import { cpSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

const args = process.argv.slice(2);
const isWatch = args.includes('--watch');
const targetArg = args.find((a) => a.startsWith('--target='))?.split('=')[1] ?? 'chrome';

const targets = targetArg === 'all' ? ['chrome', 'firefox'] : [targetArg];

function getOutDir(target) {
  return target === 'firefox' ? resolve(rootDir, 'dist-firefox') : resolve(rootDir, 'dist');
}

function writeManifestForTarget(target, outDir) {
  const baseManifest = JSON.parse(readFileSync(resolve(rootDir, 'manifest.json'), 'utf8'));

  if (target === 'firefox') {
    const firefoxManifest = {
      ...baseManifest,
      background: {
        scripts: ['background.js'],
        type: 'module',
      },
      browser_specific_settings: {
        gecko: {
          id: 'midnight-guard@muhi-huki.github.io',
          strict_min_version: '128.0',
          data_collection_permissions: {
            required: ['none'],
          },
        },
      },
    };
    writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify(firefoxManifest, null, 2) + '\n');
  } else {
    cpSync(resolve(rootDir, 'manifest.json'), resolve(outDir, 'manifest.json'));
  }
}

function copyStaticAssets(target, outDir) {
  mkdirSync(resolve(outDir, 'popup'), { recursive: true });
  mkdirSync(resolve(outDir, 'icons'), { recursive: true });
  writeManifestForTarget(target, outDir);
  cpSync(resolve(rootDir, 'src/popup/popup.html'), resolve(outDir, 'popup/popup.html'));
  cpSync(resolve(rootDir, 'src/popup/popup.css'), resolve(outDir, 'popup/popup.css'));
  if (existsSync(resolve(rootDir, 'assets/icons'))) {
    cpSync(resolve(rootDir, 'assets/icons'), resolve(outDir, 'icons'), { recursive: true });
  }
}

function createEntryConfigs(target, outDir) {
  const commonOptions = {
    bundle: true,
    sourcemap: false,
    target: target === 'firefox' ? 'firefox128' : 'chrome120',
    minify: false,
    logLevel: 'info',
  };

  return [
    {
      ...commonOptions,
      entryPoints: [resolve(rootDir, 'src/background/index.ts')],
      outfile: resolve(outDir, 'background.js'),
      format: 'esm',
    },
    {
      ...commonOptions,
      entryPoints: [resolve(rootDir, 'src/content/guard-banner.ts')],
      outfile: resolve(outDir, 'content/guard-banner.js'),
      format: 'iife',
    },
    {
      ...commonOptions,
      entryPoints: [resolve(rootDir, 'src/content/wallet-guard.ts')],
      outfile: resolve(outDir, 'content/wallet-guard.js'),
      format: 'iife',
    },
    {
      ...commonOptions,
      entryPoints: [resolve(rootDir, 'src/popup/popup.ts')],
      outfile: resolve(outDir, 'popup/popup.js'),
      format: 'esm',
    },
  ];
}

async function run() {
  const allEntryConfigs = [];

  for (const target of targets) {
    const outDir = getOutDir(target);
    if (!isWatch && existsSync(outDir)) {
      rmSync(outDir, { recursive: true, force: true });
    }
    mkdirSync(outDir, { recursive: true });
    copyStaticAssets(target, outDir);
    allEntryConfigs.push(...createEntryConfigs(target, outDir));
  }

  if (isWatch) {
    const contexts = await Promise.all(allEntryConfigs.map((cfg) => context(cfg)));
    await Promise.all(contexts.map((ctx) => ctx.watch()));
    console.log(`Watching Midnight Guard (${targets.join(', ')})...`);
  } else {
    await Promise.all(allEntryConfigs.map((cfg) => build(cfg)));
    console.log(`Built Midnight Guard for: ${targets.join(', ')}`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
