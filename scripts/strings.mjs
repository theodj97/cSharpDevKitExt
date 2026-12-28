// Every text shown at run time: arguments of t(), l10n.t() and l10n.m().
import fs from 'node:fs';
import path from 'node:path';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
export function strings() {
  const out = new Set();
  for (const f of walk('src')) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?<![\w.])(?:t|l10n\.m|vscode\.l10n\.t)\(\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g)) {
      out.add(new Function(`return ${m[1]}`)());
    }
  }
  return [...out];
}
