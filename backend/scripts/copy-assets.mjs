import { cp, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const backendDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(backendDir, 'dist');

const assets = [
  ['src/setup/defaultSettings', 'setup/defaultSettings', true],
  ['src/setup/setupConfig.json', 'setup/setupConfig.json', true],
  ['src/pdf', 'pdf', true],
  ['src/locale/translation', 'locale/translation', true],
  ['src/public', 'public', false],
];

for (const [from, to, required] of assets) {
  const source = path.join(backendDir, from);
  const target = path.join(distDir, to);
  try {
    if (!existsSync(source)) {
      if (required) {
        throw new Error(`Required asset missing: ${source}`);
      }
      await mkdir(target, { recursive: true });
      continue;
    }
    await mkdir(path.dirname(target), { recursive: true });
    await cp(source, target, { recursive: true, force: true });
  } catch (error) {
    console.error(`copy-assets: cannot copy ${from} -> ${to}: ${error.message}`);
    process.exitCode = 1;
  }
}
