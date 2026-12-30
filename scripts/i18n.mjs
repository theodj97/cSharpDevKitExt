// Writes the translated files from i18n/<language>.json, which maps each English text to its translation:
// package.nls.<language>.json (manifest) and l10n/bundle.l10n.<language>.json (messages). Fails on any gap.
import fs from 'node:fs';
import { strings } from './strings.mjs';

export const LANGUAGES = ['cs', 'de', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt-br', 'ru', 'tr', 'zh-cn', 'zh-tw'];

/** What a translation must keep exactly: placeholders, command links, setting names and icons. */
export const fixedParts = (s) => [...s.matchAll(/\{\d\}|\]\(command:[\w.]+\)|\$\([\w-]+\)/g)].map((m) => m[0]).sort();

export function generate() {
  const manifest = JSON.parse(fs.readFileSync('package.nls.json', 'utf8'));
  const messages = strings();
  const problems = [];
  for (const language of LANGUAGES) {
    const table = JSON.parse(fs.readFileSync(`i18n/${language}.json`, 'utf8'));
    const translate = (en) => {
      if (!table[en]) problems.push(`${language}: missing ${JSON.stringify(en)}`);
      else if (String(fixedParts(table[en])) !== String(fixedParts(en))) problems.push(`${language}: placeholders differ in ${JSON.stringify(en)}`);
      return table[en];
    };
    const write = (file, object) => fs.writeFileSync(file, JSON.stringify(object, null, 2) + '\n');
    write(`package.nls.${language}.json`, Object.fromEntries(Object.entries(manifest).map(([k, en]) => [k, translate(en)])));
    write(`l10n/bundle.l10n.${language}.json`, Object.fromEntries(messages.map((en) => [en, translate(en)])));
  }
  if (problems.length) throw new Error(problems.join('\n'));
  console.log(`${LANGUAGES.length} languages, ${Object.keys(manifest).length} manifest texts and ${messages.length} messages each`);
}

if (import.meta.url === `file://${process.argv[1]}`) generate();
