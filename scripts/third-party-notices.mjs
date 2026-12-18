// Preserve installed package license texts in the static distribution.
import { readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const visited = new Set(), packages = new Map();
function entries(dir) { try { return readdirSync(dir); } catch { return []; } }
function inspect(dir) {
  let real; try { real = realpathSync(dir); } catch { return; }
  if (visited.has(real)) return; visited.add(real);
  try {
    const info = JSON.parse(readFileSync(join(real, 'package.json'), 'utf8'));
    if (!info.name || !info.version) return;
    const texts = [];
    for (const name of entries(real).filter(n => /^(licen[cs]e|copying|notice)([._-].*)?$/i.test(n))) {
      try { texts.push(name + '\n' + readFileSync(join(real, name), 'utf8')); } catch {}
    }
    const key = info.name + '@' + info.version;
    const record = key + '\nDeclared license: ' + JSON.stringify(info.license ?? 'not specified') + '\n' + (texts.join('\n\n') || 'No root license or notice text found; review package separately.');
    if (!packages.has(key) || texts.length) packages.set(key, record);
  } catch {}
  scan(join(real,'node_modules'));
}
function scan(dir) {
  for (const n of entries(dir)) {
    const p = join(dir,n);
    if (n === '.bun' || n === '.pnpm') { for (const entry of entries(p)) scan(join(p,entry,'node_modules')); continue; }
    if (n.startsWith('.')) continue;
    if (n.startsWith('@')) { for (const child of entries(p)) inspect(join(p,child)); }
    else inspect(p);
  }
}
scan('node_modules');
if (!packages.size) console.warn('No installed package license entries found.');
writeFileSync('static/third-party-notices.txt','PackTrack — installed third-party package notices\nIncludes build and runtime dependencies. Missing texts require additional review.\n\n' + [...packages.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v).join('\n\n--------------------\n\n') + '\n');
console.log('Collected third-party notices for ' + packages.size + ' installed packages.');
