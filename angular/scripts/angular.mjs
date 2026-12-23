import { mkdirSync, readFileSync, existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
mkdirSync('.themes', {recursive:true});
for (const suffix of ['', '-dark']) {
  const theme = 'tailwind3' + suffix;
  const root = 'node_modules/@syncfusion/ej2-' + theme + '-theme/styles/';
  const css = readFileSync(root + theme + '.css','utf8');
  writeFileSync('.themes/' + theme + '.css',css.replace(/@import "([^"]+)";/g,
    (_,path)=>readFileSync(root + path,'utf8')));
}

// Prefer this app's key when the shell also sets a key for another release.
const local = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
const key = local.SYNCFUSION_LICENSE_KEY?.trim() || process.env.SYNCFUSION_LICENSE_KEY?.trim() || '';
if (!key) console.warn('No Syncfusion license configured. Trial UI may appear.');
const file = 'src/license.ts';
writeFileSync(file, 'export const key = ' + JSON.stringify(key) + ';\n', {mode: 0o600, flag: 'wx'});
try {
  const result = spawnSync(process.execPath, ['node_modules/@angular/cli/bin/ng.js', ...process.argv.slice(2)], {stdio:'inherit'});
  process.exitCode = result.status ?? 1;
} finally {
  unlinkSync(file);
}
