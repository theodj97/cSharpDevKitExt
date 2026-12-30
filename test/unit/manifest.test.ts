import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
// @ts-ignore plain script module
import { strings } from '../../scripts/strings.mjs';
// @ts-ignore plain script module
import { fixedParts, LANGUAGES } from '../../scripts/i18n.mjs';

const json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

const used = () => [...fs.readFileSync('package.json', 'utf8').matchAll(/"%([^%"]+)%"/g)].map((m) => m[1]);

test('the languages of C# Dev Kit are all shipped', () => {
  assert.deepEqual(LANGUAGES, ['cs', 'de', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt-br', 'ru', 'tr', 'zh-cn', 'zh-tw']);
});

test('every manifest text has a value in English and in every language', () => {
  const en = json('package.nls.json');
  for (const k of used()) assert.ok(en[k], `en ${k}`);
  for (const language of LANGUAGES) {
    const other = json(`package.nls.${language}.json`);
    assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort(), language);
    for (const k of Object.keys(en)) assert.deepEqual(fixedParts(other[k]), fixedParts(en[k]), `${language} ${k}`);
  }
});

test('every run-time message is translated, with the same placeholders', () => {
  for (const language of LANGUAGES) {
    const bundle = json(`l10n/bundle.l10n.${language}.json`);
    assert.deepEqual(Object.keys(bundle).sort(), strings().sort(), language);
    for (const s of strings()) assert.deepEqual(fixedParts(bundle[s]), fixedParts(s), `${language}: ${s}`);
  }
});

test('the generated translations are the ones in i18n/', () => {
  const en = json('package.nls.json');
  for (const language of LANGUAGES) {
    const table = json(`i18n/${language}.json`), nls = json(`package.nls.${language}.json`), bundle = json(`l10n/bundle.l10n.${language}.json`);
    for (const k of Object.keys(en)) assert.equal(nls[k], table[en[k]], `${language} ${k}: run node scripts/gen-manifest.mjs`);
    for (const s of strings()) assert.equal(bundle[s], table[s], `${language}: run node scripts/i18n.mjs`);
  }
});

test('every icon the tree asks for exists, light and dark', () => {
  const names = [...fs.readFileSync('src/tree.ts', 'utf8').matchAll(/'(solution(?:-folder)?|project-[\w-]+|dependencies(?:-warning)?|package(?:-warning)?|framework)'/g)].map((m) => m[1]);
  assert.ok(names.length > 8, String(names));
  for (const name of names) for (const theme of ['light', 'dark']) assert.ok(fs.existsSync(`media/icons/${theme}/${name}.svg`), `${theme}/${name}`);
});

test('every command a menu, key binding or view names is declared', () => {
  const c = json('package.json').contributes;
  const commands = new Set(c.commands.map((x: any) => x.command));
  const submenus = new Set(c.submenus.map((x: any) => x.id));
  for (const list of Object.values<any>(c.menus)) for (const i of list) assert.ok(i.submenu ? submenus.has(i.submenu) : commands.has(i.command), JSON.stringify(i));
  const source = fs.readdirSync('src', { recursive: true }).filter((f) => String(f).endsWith('.ts')).map((f) => fs.readFileSync(`src/${f}`, 'utf8')).join('\n');
  for (const id of commands as Set<string>) {
    const short = id.replace('sharpbench.', '');
    const verb = short.replace(/(Solution|Folder)$/, '');
    assert.ok(source.includes(`'${short}'`) || source.includes('`${verb}Solution`') && ['build', 'rebuild', 'clean', 'restore'].includes(verb), `no handler for ${id}`);
  }
});

test('command icons and the context keys menus ask for are real', () => {
  const c = json('package.json').contributes;
  // A shifted column once put a translation where the icon goes, and the icon where the condition goes.
  for (const x of c.commands) if (x.icon) assert.match(x.icon, /^\$\([a-z0-9-]+\)$/, x.command);
  const source = fs.readdirSync('src', { recursive: true }).filter((f) => String(f).endsWith('.ts')).map((f) => fs.readFileSync(`src/${f}`, 'utf8')).join('\n');
  const conditions = [...Object.values<any>(c.menus).flat(), ...c.keybindings].map((i: any) => i.when).filter(Boolean);
  const own = new Set(conditions.flatMap((w: string) => w.match(/(?<![\w.])sharpbench\.\w+(?![\w.])/g) ?? []));
  for (const key of own) if (key !== 'sharpbench.solutionExplorer') assert.ok(source.includes(`'${key}'`) || source.includes(`c('${key.replace('sharpbench.', '')}'`), `nothing sets ${key}`);
  for (const w of conditions) assert.doesNotMatch(w, /^(?!false$|true$)[a-z-]+$/, `not a condition: ${w}`);
});

test('no key binding takes Enter away from opening a tree row', () => {
  for (const k of json('package.json').contributes.keybindings) for (const key of [k.key, k.mac]) assert.notEqual(key, 'enter', k.command);
});
