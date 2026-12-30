// Takes the screenshots of the README, and one per language to look at the translations on screen.
// Usage: node test/e2e/screens.mjs [languages…]   (their language packs must be installed for that editor)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { start, copyFixture, reinstall, root } from './harness.mjs';

const out = path.join(root, 'docs/screenshots');
fs.mkdirSync(out, { recursive: true });

async function open(options = {}) {
  const folder = copyFixture();
  fs.rmSync(path.join(folder, 'DemoClassic.sln'));
  execFileSync('dotnet', ['restore', 'Demo.slnx'], { cwd: folder, stdio: 'ignore' });
  const app = await start(folder, options);
  await app.page.locator('[role="treeitem"]', { hasText: 'Demo' }).first().waitFor({ timeout: 90000 });
  await app.sleep(8000);
  return app;
}
/** Only the view, unfolded, with nothing else open in the Explorer. The view's name is translated, but keeps "C#". */
async function tree(app) {
  const open = await app.page.locator('.part.sidebar .pane-header[aria-expanded="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  for (const label of open.filter((l) => !l.includes('C#'))) await app.page.locator(`.part.sidebar .pane-header[aria-label="${label}"]`).click();
  const header = app.page.locator('.part.sidebar .pane-header[aria-label*="C#"]').first();
  if ((await header.getAttribute('aria-expanded')) === 'false') await header.click();
  await app.sleep(1000);
  const view = app.page.locator('.part.sidebar .split-view-view:has(> .pane > .pane-header[aria-label*="C#"])').first();
  for (const name of ['src', 'App', 'Dependencies']) {
    const row = view.locator('[role="treeitem"][aria-expanded="false"]').filter({ has: app.page.locator('.label-name', { hasText: new RegExp(`^${name}$`) }) }).first();
    if (await row.count()) { await row.locator('.monaco-tl-twistie').click(); await app.sleep(1000); }
  }
}

reinstall();
const languages = process.argv.slice(2);

if (!languages.length) {
  const app = await open({ settings: { 'workbench.colorTheme': 'Default Dark Modern', 'workbench.secondarySideBar.defaultVisibility': 'hidden' } });
  await app.focusSolution();
  for (const n of ['src', 'App', 'Dependencies', 'Frameworks', 'tests', 'Web', 'Properties']) await app.expand(n);
  await app.open('Program.cs App');
  await app.sleep(3000);
  await app.command('View: Close Other Editors in Group'); // the Welcome tab carries the editor's own logo
  await app.sleep(1000);
  await app.page.screenshot({ path: path.join(out, 'tree.png') });
  await app.command('Testing: Focus on Test Explorer View');
  await app.command('Test: Run All Tests');
  await app.page.locator('text=6/9').first().waitFor({ timeout: 180000 });
  await app.open('App.XTests CalculatorTests.cs', 8);
  await app.sleep(4000);
  await app.command('View: Close Other Editors in Group'); // the Welcome tab carries the editor's own logo
  await app.sleep(1000);
  await app.page.screenshot({ path: path.join(out, 'tests.png') });
  await app.stop();
}

for (const locale of languages) {
  const app = await open({ locale });
  await tree(app);
  await app.page.locator('.part.sidebar [role="treeitem"]', { hasText: 'src' }).first().click({ button: 'right' });
  await app.sleep(1500);
  await app.shot(`lang-${locale.toLowerCase()}`);
  await app.stop();
}
