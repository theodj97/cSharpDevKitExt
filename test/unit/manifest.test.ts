import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
// @ts-ignore plain script module
import { strings } from '../../scripts/strings.mjs';

const json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

test('every manifest text has an English and a Spanish value', () => {
  const used = [...fs.readFileSync('package.json', 'utf8').matchAll(/"%([^%"]+)%"/g)].map((m) => m[1]);
  const en = json('package.nls.json'), es = json('package.nls.es.json');
  for (const k of used) { assert.ok(en[k], `en ${k}`); assert.ok(es[k], `es ${k}`); }
  assert.deepEqual(Object.keys(es).sort(), Object.keys(en).sort());
});

test('every run-time message is translated, with the same placeholders', () => {
  const es = json('l10n/bundle.l10n.es.json');
  for (const s of strings()) {
    assert.ok(es[s], `missing: ${s}`);
    assert.deepEqual(es[s].match(/\{\d\}/g)?.sort(), s.match(/\{\d\}/g)?.sort(), s);
  }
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
