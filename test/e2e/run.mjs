// End to end: the packaged .vsix in a real VSCodium, driven through its user interface.
// Usage: node test/e2e/run.mjs [name filter]
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { start, copyFixture, reinstall, editor } from './harness.mjs';

const only = process.argv[2];
const scenarios = [];
const scenario = (name, f, options = {}) => scenarios.push({ name, f, ...options });
/** Test processes still alive for this copy of the fixture. */
const testProcesses = (app) => Number(execFileSync('sh', ['-c', `pgrep -fc '${app.folder}/[t]ests/' || true`]).toString()) || 0;
const read = (app, rel) => fs.readFileSync(path.join(app.folder, rel), 'utf8');
const exists = (app, rel) => fs.existsSync(path.join(app.folder, rel));
async function until(check, what, timeout = 90000) {
  const end = Date.now() + timeout;
  for (;;) {
    try { const v = await check(); if (v) return v; } catch {}
    if (Date.now() > end) throw new Error('timed out waiting for ' + what);
    await new Promise((r) => setTimeout(r, 500));
  }
}
const ready = (app) => until(async () => (await app.page.locator('[role="treeitem"]', { hasText: 'projects · Debug' }).count()) > 0, 'the solution tree');
const sharpLog = (app) => {
  const dir = path.resolve('.editor-test', editor.data, 'logs');
  const file = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('Sharp Bench.log')).sort().pop();
  return file ? fs.readFileSync(path.join(dir, file), 'utf8') : '';
};
const treeHas = (app, label) => until(async () => (await app.rows()).some((r) => r.trim() === label), `"${label}" in the tree`);

scenario('solution tree', async (app) => {
  await app.focusSolution();
  for (const n of ['src', 'App', 'Dependencies', 'Projects', 'tests', 'Web', 'Properties']) await app.expand(n);
  const rows = (await app.rows()).map((r) => r.trim());
  for (const n of ['App', 'Lib', 'Web', 'App.XTests', 'App.NTests', 'App.MTests', 'Program.cs', 'launchSettings.json']) assert.ok(rows.includes(n), `missing ${n} in ${rows}`);
});

scenario('tests: run all, counts match dotnet test', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await until(async () => (await app.page.locator('[role="treeitem"]', { hasText: 'App.XTests' }).count()) > 0, 'discovered tests');
  await app.command('Test: Run All Tests');
  // 3 frameworks x (Adds, Divides pass; FailsOnPurpose fails; Skipped skipped)
  await until(async () => (await app.page.locator('text=6/9').count()) > 0, '6 of 9 passed', 180000);
});

scenario('debug: F5 without launch.json stops on a breakpoint', async (app) => {
  await app.open('Program.cs App', 6);
  await app.page.keyboard.press('F9');
  await app.page.keyboard.press('F5');
  await app.answer(undefined, { match: '.NET 5+' });
  await app.answer('App', { match: 'src/App/App.csproj' });
  await until(async () => (await app.page.locator('.debug-top-stack-frame-column, .codicon-debug-stackframe, .codicon-debug-breakpoint-stackframe').count()) > 0, 'the breakpoint', 180000);
  assert.ok(!exists(app, '.vscode/launch.json'));
  await app.page.keyboard.press('Shift+F5');
});

scenario('debug a single test stops on a breakpoint', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await app.open('App.XTests CalculatorTests.cs', 8);
  await app.page.keyboard.press('F9');
  await until(async () => (await app.page.locator('.testing-run-glyph, [class*="testing-run"]').count()) > 0, 'test glyphs', 120000);
  await app.command('Test: Debug Test at Cursor');
  await until(async () => (await app.page.locator('.debug-top-stack-frame-column, .codicon-debug-stackframe, .codicon-debug-breakpoint-stackframe').count()) > 0, 'the test breakpoint', 180000);
  await app.page.keyboard.press('Shift+F5');
  await until(() => testProcesses(app) <= 0, 'the test processes to end after Stop', 60000);
});

scenario('cold open: an unrestored clone shows no error and lists its tests', async (app) => {
  const projects = ['src/App', 'src/Lib', 'src/Web', 'tests/App.XTests', 'tests/App.NTests', 'tests/App.MTests'];
  await until(() => projects.every((p) => exists(app, `${p}/obj/project.assets.json`)), 'the restore', 180000);
  await app.sleep(20000);
  assert.deepEqual(await app.notifications(), []);
  await app.command('Testing: Focus on Test Explorer View');
  for (const p of ['App.XTests', 'App.NTests', 'App.MTests']) await until(async () => (await app.page.locator('[role="treeitem"]', { hasText: p }).count()) > 0, p);
}, { restore: false });

scenario('tests: inherited tests and derived attributes are never dropped', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await until(async () => (await app.page.locator('[role="treeitem"]', { hasText: 'App.XTests' }).count()) > 0, 'discovered tests');
  await app.command('Test: Run All Tests');
  // The fixture's 6 of 9, plus Own (passes), the inherited FromBase and the derived attribute (both fail).
  await until(async () => (await app.page.locator('text=7/12').count()) > 0, '7 of 12 passed', 180000);
  // Saving a file rediscovers the tests: the failure nobody could see in the source must stay.
  const inherited = () => app.page.locator('.test-explorer [role="treeitem"][aria-label*="FromBase"]');
  await app.page.locator('.activitybar a[aria-label^="Testing"]').click({ force: true });
  await app.sleep(1500);
  if (!(await app.page.locator('.test-explorer').isVisible())) {
    await app.page.locator('.activitybar a[aria-label^="Testing"]').click({ force: true });
    await app.sleep(1500);
  }
  
  // Filtering opens the branches that hold a match.
  await app.page.mouse.click(180, 86);
  await app.page.keyboard.type('FromBase');
  await app.sleep(2000);
  await until(async () => (await inherited().count()) > 0, 'the inherited test in the list');
  fs.appendFileSync(path.join(app.folder, 'src/Lib/Calculator.cs'), '// touched\n');
  await app.sleep(8000);
  assert.ok((await inherited().count()) > 0, 'the inherited test vanished after a save');
  assert.match(await inherited().first().getAttribute('aria-label'), /fail/i);
  // Deleted from the source: the next run takes it off the list, even though other tests still fail.
  const extra = path.join(app.folder, 'tests/App.XTests/Extra.cs');
  fs.writeFileSync(extra, fs.readFileSync(extra, 'utf8').replace(/\[Fact\] public void FromBase\(\)[^;]*;/, ''));
  await app.sleep(3000);
  await app.command('Test: Run All Tests');
  await until(async () => (await inherited().count()) === 0, 'the deleted test to leave the list', 180000);
}, {
  prepare: (folder) => fs.writeFileSync(path.join(folder, 'tests/App.XTests/Extra.cs'), `using Xunit;
namespace App.XTests;
public abstract class BaseTests { [Fact] public void FromBase() => Assert.True(false); }
public class DerivedTests : BaseTests { [Fact] public void Own() { } }
public sealed class Slow : FactAttribute { }
public class CustomTests { [Slow] public void Custom() => Assert.True(false); }
`),
});

scenario('debug: the web project stops on a breakpoint', async (app) => {
  await app.open('Program.cs Web', 7);
  await app.page.keyboard.press('F9');
  await app.page.keyboard.press('F5');
  await app.answer(undefined, { match: '.NET 5+' });
  await app.answer('Web', { match: 'src/Web/Web.csproj' });
  await until(async () => (await app.page.locator('.debug-top-stack-frame-column, .codicon-debug-stackframe, .codicon-debug-breakpoint-stackframe').count()) > 0, 'the breakpoint', 180000);
  await app.page.keyboard.press('Shift+F5');
});

scenario('"Open Without a Solution" is remembered after a reload', async (app) => {
  await app.command('.NET: Open Without a Solution');
  await app.focusSolution();
  const workspace = () => app.page.locator('[role="treeitem"]', { hasText: 'no solution file' });
  await until(async () => (await workspace().count()) > 0, 'workspace mode');
  await app.sleep(3000);
  await app.page.reload();
  await app.page.locator('.monaco-workbench').waitFor({ timeout: 60000 });
  await app.sleep(10000);
  await app.focusSolution();
  await until(async () => (await workspace().count()) > 0, 'workspace mode after the reload');
});

// The summary of the last run in the Testing view, such as "1/1".
const counted = (app, text) => until(async () => (await app.page.locator(`text=${text}`).count()) > 0, `${text} passed`, 180000);

scenario('tests: one test runs and debugs in each framework', async (app) => {
  for (const [p, line] of [['X', 8], ['N', 9], ['M', 9]]) {
    await app.open(`App.${p}Tests CalculatorTests.cs`, line);
    await app.command('Testing: Focus on Test Explorer View');
    await app.open(`App.${p}Tests CalculatorTests.cs`, line);
    await until(async () => (await app.page.locator('[class*="testing-run"]').count()) > 0, 'test glyphs', 120000);
    await app.command('Test: Run Test at Cursor');
    await counted(app, '1/1');
    await app.sleep(1000);
  }
  await app.open('App.NTests CalculatorTests.cs', 9);
  await app.page.keyboard.press('F9');
  await app.command('Test: Debug Test at Cursor');
  await until(async () => (await app.page.locator('.debug-top-stack-frame-column, .codicon-debug-stackframe, .codicon-debug-breakpoint-stackframe').count()) > 0, 'the NUnit breakpoint', 180000);
  await app.page.keyboard.press('Shift+F5');
  await until(() => testProcesses(app) <= 0, 'the NUnit test processes to end after Stop', 60000);
});

scenario('tests: an NUnit fixture with arguments reports its failure', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await app.open('App.NTests Fx.cs', 5);
  await until(async () => (await app.page.locator('[class*="testing-run"]').count()) > 0, 'test glyphs', 120000);
  await app.command('Test: Run Test at Cursor');
  await counted(app, '0/1');
}, {
  prepare: (folder) => fs.writeFileSync(path.join(folder, 'tests/App.NTests/Fx.cs'), `using NUnit.Framework;
namespace App.NTests;
[TestFixture(1)] [TestFixture(2)]
public class Fx(int a) {
  [Test] public void Param() => Assert.That(a, Is.EqualTo(1));
}
`),
});

scenario('switching solution shows no error', async (app) => {
  // Watch twice a second: the toast does not stay.
  await app.open('Calculator.cs');
  await app.sleep(15000);
  const seen = new Set();
  const watch = setInterval(() => app.notifications().then((n) => n.forEach((x) => seen.add(x)), () => {}), 500);
  try {
    await app.command('.NET: Switch Solution');
    await app.answer('Other', { match: 'Other.slnx' });
    await app.focusSolution();
    await until(async () => (await app.page.locator('[role="treeitem"]', { hasText: 'Other' }).count()) > 0, 'the other solution');
    await app.sleep(25000);
  } finally { clearInterval(watch); }
  assert.deepEqual([...seen].filter((n) => /fail|error/i.test(n)), []);
}, { prepare: (folder) => fs.copyFileSync(path.join(folder, 'Demo.slnx'), path.join(folder, 'Other.slnx')) });

// Opens the Testing view (the results panel can leave it closed) and filters it to one name.
const testRow = async (app, name) => {
  for (let i = 0; i < 2 && !(await app.page.locator('.test-explorer').isVisible()); i++) {
    await app.page.locator('.activitybar a[aria-label^="Testing"]').click({ force: true });
    await app.sleep(1500);
  }
  await app.page.mouse.click(180, 86);
  await app.page.keyboard.press('Control+a');
  await app.page.keyboard.type(name);
  await app.sleep(2000);
  return app.page.locator(`.test-explorer [role="treeitem"][aria-label*="${name}"]`).first().getAttribute('aria-label');
};

scenario('tests: the links above the code run and debug', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await app.open('App.XTests CalculatorTests.cs', 8);
  const lens = (title) => app.page.locator('.codelens-decoration a', { hasText: new RegExp(`^${title}$`) }).first();
  await lens('Run Test').waitFor({ timeout: 120000 });
  await lens('Run Test').click();
  await counted(app, '1/1');
  await app.page.keyboard.press('F9');
  await lens('Debug Test').click();
  await until(async () => (await app.page.locator('.debug-top-stack-frame-column, .codicon-debug-stackframe, .codicon-debug-breakpoint-stackframe').count()) > 0, 'the breakpoint from the link', 180000);
  await app.page.keyboard.press('Shift+F5');
  await until(() => testProcesses(app) <= 0, 'the test processes to end after Stop', 60000);
  assert.deepEqual((await app.notifications()).filter((n) => /command not found/i.test(n)), []);
});

scenario('tests: a crashed test process is never shown as skipped', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await until(async () => (await app.page.locator('[role="treeitem"]', { hasText: 'App.XTests' }).count()) > 0, 'discovered tests');
  await app.command('Test: Run All Tests');
  await app.sleep(30000);
  const label = await testRow(app, 'ZCrash');
  assert.match(label, /error/i, label);
}, {
  prepare: (folder) => fs.writeFileSync(path.join(folder, 'tests/App.XTests/Crash.cs'), `using Xunit;
namespace App.XTests;
public class CrashTests { [Fact] public void ZCrash() => System.Environment.FailFast("boom"); }
`),
});

scenario('tests: a named NUnit case runs alone and updates on every run', async (app) => {
  await app.open('App.NTests Named.cs', 4);
  await until(async () => (await app.page.locator('[class*="testing-run"]').count()) > 0, 'test glyphs', 120000);
  await app.command('Test: Run Test at Cursor');
  await app.sleep(15000);
  const file = path.join(app.folder, 'tests/App.NTests/Named.cs');
  assert.match(await testRow(app, 'Named one'), /fail/i);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Is.EqualTo(2)', 'Is.EqualTo(1)'));
  await app.open('App.NTests Named.cs', 4);
  await app.sleep(3000);
  await app.command('Test: Run Test at Cursor');
  await app.sleep(15000);
  assert.match(await testRow(app, 'Named one'), /pass/i);
  assert.ok(!exists(app, 'side.txt'), 'another test of the project ran');
}, {
  prepare: (folder) => fs.writeFileSync(path.join(folder, 'tests/App.NTests/Named.cs'), `using NUnit.Framework;
namespace App.NTests;
public class NamedTests {
  [TestCase(1, TestName = "Named one")] public void Named(int a) => Assert.That(a, Is.EqualTo(2));
}
public class SideTests { [Test] public void Side() => System.IO.File.AppendAllText("${path.join(folder, 'side.txt')}", "x"); }
`),
});

const lensOn = (app, title, nth = 0) => app.page.locator('.codelens-decoration a', { hasText: new RegExp(`^${title}$`) }).nth(nth);
const testLog = (app) => sharpLog(app).split('\n').filter((l) => / dotnet(\.exe)? test |dotnet test /.test(l)).join('\n');

scenario('tests: the links still work after the page has been open a while', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await app.sleep(8000);
  await app.open('App.XTests CalculatorTests.cs', 8);
  await lensOn(app, 'Run Test').waitFor({ timeout: 120000 });
  await app.sleep(8000);
  await lensOn(app, 'Run Test').click();
  await counted(app, '1/1');
  assert.deepEqual((await app.notifications()).filter((n) => /command not found/i.test(n)), []);
}, {
  prepare: (folder) => ['One', 'Two'].forEach((n) => fs.writeFileSync(path.join(folder, `tests/App.XTests/${n}Tests.cs`), `using Xunit;
namespace App.XTests;
public class ${n}Tests { [Fact] public void ${n}() { } }
`)),
});

scenario('tests: a link runs its own test with unsaved lines and in a split class', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await app.open('App.XTests Part.B.cs', 1);
  await lensOn(app, 'Run All Tests', 1).waitFor({ timeout: 120000 });
  await lensOn(app, 'Run All Tests', 1).click();
  await until(() => /FullyQualifiedName~App\.XTests\.PartTests\./.test(testLog(app)), 'PartTests to run', 120000);
  await app.open('App.XTests CalculatorTests.cs', 7);
  await app.page.keyboard.press('Home');
  await app.page.keyboard.type('[Fact] public void Brandnew() => Assert.True(true);');
  await app.page.keyboard.press('Enter');
  await app.sleep(4000);
  // The page keeps the links in no particular order: take the one highest on screen, above the new test.
  const links = await app.page.locator('.codelens-decoration a', { hasText: /^Run Test$/ }).all();
  const tops = await Promise.all(links.map(async (l) => (await l.boundingBox())?.y ?? Infinity));
  await links[tops.indexOf(Math.min(...tops))].click();
  await until(() => /FullyQualifiedName=App\.XTests\.CalculatorTests\.Brandnew/.test(testLog(app)), 'the new test to run', 120000);
}, {
  settings: { 'files.autoSave': 'off', 'editor.autoIndent': 'none', 'editor.autoClosingBrackets': 'never' },
  prepare: (folder) => {
    fs.writeFileSync(path.join(folder, 'tests/App.XTests/Part.A.cs'), 'using Xunit;\nnamespace App.XTests;\npublic partial class PartTests { [Fact] public void A() { } }\n');
    fs.writeFileSync(path.join(folder, 'tests/App.XTests/Part.B.cs'), 'using Xunit;\nnamespace App.XTests;\npublic class Before { [Fact] public void Unrelated() { } }\npublic partial class PartTests { [Fact] public void B() { } }\n');
  },
});

// A right-click menu entry of the tree. The menu is drawn inside a shadow root, which locators pierce.
const menu = async (app, row, entry) => {
  await app.row(row).click({ button: 'right' });
  await app.sleep(800);
  await app.page.getByRole('menuitem', { name: entry }).first().click();
  await app.sleep(800);
};

scenario('solution folders: create, rename with F2 and remove with Delete', async (app) => {
  await app.focusSolution();
  await app.expand('src');
  await menu(app, 'Demo', /^New Solution Folder/);
  await app.answer('tools');
  await until(() => read(app, 'Demo.slnx').includes('Name="/tools/"'), 'the new folder in the file');
  await treeHas(app, 'tools');
  await app.row('tools').click();
  await app.page.keyboard.press('F2');
  await app.answer('utilities');
  await until(() => read(app, 'Demo.slnx').includes('Name="/utilities/"') && !read(app, 'Demo.slnx').includes('/tools/'), 'the rename');
  await treeHas(app, 'utilities');
  await app.row('src').click();
  await app.page.keyboard.press('Delete');
  await app.page.getByRole('button', { name: 'Remove', exact: true }).click();
  await until(() => !read(app, 'Demo.slnx').includes('src/App'), 'src out of the solution');
  assert.ok(read(app, 'Demo.slnx').includes('App.XTests'), 'the other folder stays');
  assert.ok(exists(app, 'src/App/App.csproj') && exists(app, 'src/Lib/Calculator.cs'), 'the files stay');
});

scenario('solution folders: Delete and F2 act on the row the keyboard is on', async (app) => {
  await app.focusSolution();
  await app.expand('tests');
  await app.row('src').click(); // selects src, and folds it
  for (let i = 0; i < 2; i++) await app.page.keyboard.press('ArrowDown'); // the focus moves, the selection stays
  await app.page.keyboard.press('Delete');
  await app.page.keyboard.press('Delete'); // a second press must not queue another question
  await app.page.locator('.monaco-dialog-box', { hasText: 'App.MTests' }).waitFor({ timeout: 30000 });
  await app.page.keyboard.press('Escape');
  await app.sleep(3000);
  assert.equal(await app.page.locator('.monaco-dialog-box').count(), 0, 'a second dialog was waiting');
  await app.page.keyboard.press('ArrowUp'); // onto tests
  await app.page.keyboard.press('F2');
  await app.answer('checks');
  await until(() => read(app, 'Demo.slnx').includes('Name="/checks/"'), 'tests renamed, not src');
  assert.ok(read(app, 'Demo.slnx').includes('Name="/src/"'), 'the selected folder is untouched');
});

scenario('solution folders: build one folder, add a project into it', async (app) => {
  await app.focusSolution();
  await menu(app, 'src', /^Build$/);
  await until(() => /build .*src\.slnf exited with 0/.test(sharpLog(app)), 'the folder build', 180000);
  assert.ok(!exists(app, 'tests/App.XTests/bin/Debug/net10.0/App.XTests.dll'), 'a project outside the folder was built');
  await menu(app, 'src', /^New Project/);
  await app.answer('classlib', { match: 'classlib' });
  await app.answer('Inside');
  await app.answer(app.folder + '/src/');
  await until(() => /<Folder Name="\/src\/">(?:(?!<\/Folder>)[\s\S])*Inside\.csproj/.test(read(app, 'Demo.slnx')), 'Inside under src');
});

scenario('icons: every row of the tree draws one', async (app) => {
  await app.focusSolution();
  for (const n of ['src', 'App', 'Dependencies', 'Frameworks', 'Projects']) await app.expand(n);
  const broken = await app.view().locator('[role="treeitem"] .custom-view-tree-node-item-icon[style*="background-image"]').evaluateAll(async (els) => {
    const out = [];
    for (const e of els) {
      const url = /url\("?([^")]+)"?\)/.exec(getComputedStyle(e).backgroundImage)?.[1];
      const ok = url && await new Promise((r) => { const i = new Image(); i.onload = () => r(i.width > 0); i.onerror = () => r(false); i.src = url; });
      if (!ok) out.push(url ?? 'none');
    }
    return [els.length, out];
  });
  await app.shot('icons-tree');
  assert.ok(broken[0] >= 6, `only ${broken[0]} own icons`);
  assert.deepEqual(broken[1], []);
});

scenario('build: a compile error reaches Problems, then clean build passes', async (app) => {
  const file = path.join(app.folder, 'src/Lib/Calculator.cs');
  const good = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, good.replace('a + b;', 'a + missing;'));
  await app.command('.NET: Build');
  await until(() => /build .*Demo\.slnx exited with [1-9]/.test(sharpLog(app)), 'a failed build', 180000);
  await app.command('Problems: Focus on Problems View');
  await until(async () => (await app.page.locator('[role="treeitem"]', { hasText: 'missing' }).count()) > 0, 'the error in Problems');
  fs.writeFileSync(file, good);
  await app.command('.NET: Rebuild');
  await until(() => /rebuild .*Demo\.slnx exited with 0/.test(sharpLog(app)), 'a good rebuild', 180000);
});

scenario('files and projects: new file, new project, references, remove', async (app) => {
  await app.open('Program.cs Lib'.replace('Program.cs Lib', 'Calculator.cs'));
  await app.command('.NET: New File...');
  await app.answer('class', { match: 'class' });
  await app.answer('Widget');
  await until(() => exists(app, 'src/Lib/Widget.cs'), 'Widget.cs');
  assert.match(read(app, 'src/Lib/Widget.cs'), /namespace Lib[\s\S]*class Widget/);
  await app.page.locator('.tab', { hasText: 'Widget.cs' }).first().waitFor();
  await app.sleep(2000);

  await app.command('.NET: New Project...');
  await app.answer('classlib', { match: 'classlib' });
  await app.answer('Extra');
  await app.answer(app.folder + '/src/');
  await until(() => read(app, 'Demo.slnx').includes('Extra.csproj'), 'Extra in the solution');

  await app.command('.NET: Add Project Reference');
  await app.answer('Extra', { match: 'src/Extra/Extra.csproj' });
  const input = app.page.locator('.quick-input-widget input[type="text"]').first();
  await input.fill('Lib');
  await app.page.waitForTimeout(500);
  await app.page.keyboard.press('ArrowDown');
  await app.page.keyboard.press('Space');
  await app.page.waitForTimeout(300);
  await app.page.keyboard.press('Enter');
  await until(() => /Lib\.csproj/.test(read(app, 'src/Extra/Extra.csproj')), 'the reference');

  await app.command('.NET: Remove Project from Active Solution...');
  await app.answer('Extra', { match: 'src/Extra/Extra.csproj' });
  await app.page.getByRole('button', { name: 'Remove', exact: true }).click();
  await until(() => !read(app, 'Demo.slnx').includes('Extra.csproj'), 'Extra out of the solution');
  assert.ok(exists(app, 'src/Extra/Extra.csproj') && exists(app, 'src/Extra/Class1.cs'), 'removing must keep the files');
});

scenario('nuget: add from search, vulnerable marker, remove', async (app) => {
  const proj = 'src/Lib/Lib.csproj';
  await app.command('NuGet: Add NuGet Package...');
  await app.answer('Lib', { match: 'src/Lib/Lib.csproj' });
  await app.answer('Newtonsoft.Json', { match: 'Newtonsoft.Json' });
  await app.answer('12.0.1', { match: '12.0.1' });
  await until(() => /Newtonsoft\.Json" Version="12\.0\.1"/.test(read(app, proj)), 'the package reference');
  await app.focusSolution();
  for (const n of ['src', 'Lib', 'Dependencies', 'Packages']) await app.expand(n);
  await until(async () => (await app.view().locator('[style*="package-warning"]').count()) > 0, 'the vulnerable marker', 120000);
  await app.shot('nuget-vulnerable');
  await app.command('NuGet: Remove NuGet Package...');
  await app.answer('Lib', { match: 'src/Lib/Lib.csproj' });
  await app.answer('Newtonsoft', { match: 'Newtonsoft.Json' });
  await until(() => !read(app, proj).includes('Newtonsoft'), 'the package removed');
});

scenario('secrets, health check, msbuild completion', async (app) => {
  await app.command('.NET: Manage User Secrets');
  await app.answer('App', { match: 'src/App/App.csproj' });
  await until(() => read(app, 'src/App/App.csproj').includes('UserSecretsId'), 'the secrets id');
  await until(async () => (await app.page.locator('.tab', { hasText: 'secrets.json' }).count()) > 0, 'secrets.json open');
  const id = /<UserSecretsId>([^<]+)</.exec(read(app, 'src/App/App.csproj'))[1];
  fs.rmSync(path.join(process.env.HOME, '.microsoft/usersecrets', id), { recursive: true, force: true });

  await app.command('C#: Check Health');
  const frame = app.page.frameLocator("iframe.webview").frameLocator("iframe#active-frame");
  await frame.locator('text=Everything looks good').waitFor({ timeout: 90000 });
  await app.shot('health');

  await app.open('App.csproj');
  await app.page.locator('.monaco-editor .view-line', { hasText: '<Nullable>' }).click();
  await app.page.keyboard.press('End');
  await app.page.keyboard.press('Enter');
  await app.page.keyboard.type('<Treat');
  await app.page.locator('.suggest-widget .monaco-list-row', { hasText: 'TreatWarningsAsErrors' }).first().waitFor({ timeout: 30000 });
  await app.shot('msbuild-completion');
});

scenario('publish and run without debugging', async (app) => {
  await app.command('Debug: Start without Debugging');
  if (await app.quickOpen()) await app.answer('App', { match: 'src/App/App.csproj' });
  await until(async () => (await app.page.locator('.xterm-rows', { hasText: 'Total: 6' }).count()) > 0 || /Total: 6/.test(await app.page.locator('.terminal').first().innerText()), 'the program output', 120000);
});

scenario('coverage', async (app) => {
  await app.command('Testing: Focus on Test Explorer View');
  await until(async () => (await app.page.locator('[role="treeitem"]', { hasText: 'App.XTests' }).count()) > 0, 'discovered tests');
  await app.command('Test: Run All Tests with Coverage');
  await until(async () => (await app.page.locator('[role="treeitem"]', { hasText: 'Calculator.cs' }).count()) > 0, 'coverage for Calculator.cs', 180000);
  await app.shot('coverage');
});

scenario('no solution: the view says what to do', async (app) => {
  await app.focusSolution();
  await app.view().locator('text=New Project').first().waitFor({ timeout: 30000 });
  await app.shot('empty');
});

reinstall();
let failed = 0;
for (const [i, s] of scenarios.entries()) {
  if (only && !s.name.includes(only)) continue;
  let folder;
  if (s.name.startsWith('no solution')) { folder = copyFixture(); for (const f of fs.readdirSync(folder)) fs.rmSync(path.join(folder, f), { recursive: true }); }
  else {
    folder = copyFixture();
    fs.rmSync(path.join(folder, 'DemoClassic.sln'));
    s.prepare?.(folder);
    if (s.restore !== false) execFileSync('dotnet', ['restore', 'Demo.slnx'], { cwd: folder, stdio: 'ignore' });
  }
  const app = await start(folder, { settings: s.settings });
  const t = Date.now();
  try {
    if (!s.name.startsWith('no solution')) await ready(app); else await app.sleep(8000);
    await s.f(app);
    console.log(`PASS ${s.name} (${Math.round((Date.now() - t) / 1000)}s)`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${s.name}: ${e.message.split('\n')[0]}`);
    await app.shot(`fail-${i}`);
  } finally { await app.stop(); }
}
process.exit(failed ? 1 : 0);
