// Opens a real solution (a copy of it) and reports what the views show and what the tests give.
// Usage: node test/e2e/real.mjs <folder with the solution> [<test file> <line with a statement inside a test>]
// With the last two it also debugs that test and waits for the breakpoint.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start, reinstall } from './harness.mjs';

const source = path.resolve(process.argv[2]);
const folder = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sharpbench-real-')), path.basename(source));
fs.cpSync(source, folder, { recursive: true, filter: (s) => !/[\\/](bin|obj|\.git)$/.test(s) });
reinstall();
const app = await start(folder);
const p = app.page;
const t0 = Date.now();
const secs = () => Math.round((Date.now() - t0) / 1000);
try {
  await p.locator('[role="treeitem"]', { hasText: /projects · Debug/ }).first().waitFor({ timeout: 120000 });
  console.log(`tree after ${secs()}s:`, await p.locator('[role="treeitem"]', { hasText: /projects · Debug/ }).first().innerText());
  await app.sleep(45000);
  await app.focusSolution();
  for (const n of ['src', 'Serilog', 'test', 'Serilog.Tests']) await app.expand(n).catch(() => {});
  await app.shot('real-tree');
  await app.command('Testing: Focus on Test Explorer View');
  await app.sleep(5000);
  await app.shot('real-discovered');
  await app.command('Test: Run All Tests');
  await p.locator('.test-explorer .result-summary, .result-summary-container').first().waitFor({ timeout: 60000 }).catch(() => {});
  let last = '';
  for (let i = 0; i < 90; i++) {
    await app.sleep(5000);
    const now = await p.locator('.result-summary-container, .result-summary').first().innerText().catch(() => '');
    const busy = await p.locator('.monaco-progress-container.active, .codicon-testing-queued-icon, .codicon-testing-loading-icon').count();
    if (now && now === last && !busy && i > 6) break;
    last = now;
  }
  console.log(`tests after ${secs()}s:`, last.replace(/\n/g, ' '));
  await app.shot('real-tests');
  console.log('notifications:', await app.notifications());
  const [file, line] = process.argv.slice(3);
  if (file) {
    await app.open(file, Number(line));
    await p.keyboard.press('F9');
    await app.sleep(5000);
    await app.command('Test: Debug Test at Cursor');
    await p.locator('.debug-top-stack-frame-column, .codicon-debug-stackframe, .codicon-debug-breakpoint-stackframe').first().waitFor({ timeout: 180000 });
    console.log(`breakpoint hit in ${file}:${line} after ${secs()}s`);
    await app.shot('real-breakpoint');
    await p.keyboard.press('Shift+F5');
    await app.sleep(5000);
  }
} catch (e) {
  console.log('FAILED', e.message.split('\n')[0]);
  await app.shot('real-fail');
} finally { await app.stop(); }
