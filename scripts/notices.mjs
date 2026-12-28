// Writes the licence texts of every package that ends up inside dist/extension.js.
import fs from 'node:fs';
import path from 'node:path';

const inputs = Object.keys(JSON.parse(fs.readFileSync('dist/meta.json', 'utf8')).inputs);
const folders = [...new Set(inputs.map((i) => /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(i)?.[1]).filter(Boolean))].sort();
const parts = folders.map((dir) => {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const file = fs.readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
  const author = typeof pkg.author === 'string' ? pkg.author : pkg.author?.name ?? '';
  const text = file ? fs.readFileSync(path.join(dir, file), 'utf8').trim()
    : `The package ships no licence file. Its package.json declares ${pkg.license}${author ? `, author ${author}` : ''}.`;
  return `${pkg.name} ${pkg.version} (${pkg.license})\n\n${text}`;
});
fs.writeFileSync('THIRD-PARTY-NOTICES.txt', `Sharp Bench includes the following packages.\n\n${parts.join(`\n\n${'-'.repeat(70)}\n\n`)}\n`);
