// Drives a real VSCodium (web server build) with a headless browser.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { chromium } from 'playwright';

export const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const vs = path.join(root, '.vscodium-test');
export const shots = path.join(root, 'test-output');

const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => r(port)); }); });

export function copyFixture(name = 'demo') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sharpbench-e2e-'));
  const target = path.join(dir, name);
  fs.cpSync(path.join(root, 'fixtures', name), target, { recursive: true, filter: (s) => !/[\\/](bin|obj)$/.test(s) });
  return target;
}

export async function start(folder, { settings = {}, keepData = false, locale } = {}) {
  const data = path.join(vs, 'data');
  if (!keepData) fs.rmSync(data, { recursive: true, force: true });
  fs.mkdirSync(path.join(data, 'data', 'Machine'), { recursive: true });
  fs.writeFileSync(path.join(data, 'data', 'Machine', 'settings.json'), JSON.stringify({
    'extensions.autoUpdate': false, 'terminal.integrated.gpuAcceleration': 'off', 'extensions.autoCheckUpdates': false, 'telemetry.telemetryLevel': 'off',
    'workbench.startupEditor': 'none', 'audioCues.enabled': false, 'accessibility.signals.debug.sound': 'off', ...settings,
  }));
  const port = await freePort();
  const server = spawn(path.join(vs, 'server/bin/codium-server'), ['--host', '127.0.0.1', '--port', String(port),
    '--without-connection-token', '--disable-workspace-trust', '--server-data-dir', data, '--logsPath', path.join(data, 'logs'), '--extensions-dir', path.join(vs, 'ext')], { detached: true });
  let log = '';
  server.stdout.on('data', (d) => (log += d));
  server.stderr.on('data', (d) => (log += d));
  for (let i = 0; !/Web UI available|Extension host agent listening/.test(log); i++) {
    if (i > 300) throw new Error('server did not start\n' + log);
    await new Promise((r) => setTimeout(r, 100));
  }
  const browser = await chromium.launch({ args: ['--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale });
  // The web build loads the webview shell from a CDN. Serve the same files from disk so no network is needed.
  const pre = path.join(vs, 'server/out/vs/workbench/contrib/webview/browser/pre');
  await page.context().route('https://*.vscode-cdn.net/**/webview/browser/pre/**', (route) => {
    const file = path.join(pre, path.basename(new URL(route.request().url()).pathname));
    return fs.existsSync(file) ? route.fulfill({ path: file }) : route.continue();
  });
  if (locale) await page.addInitScript((l) => { localStorage.setItem('vscode.nls.locale', l); document.cookie = 'vscode.nls.locale=' + l; }, locale.slice(0, 2));
  await page.goto(`http://127.0.0.1:${port}/?folder=${encodeURIComponent(folder)}`);
  await page.locator('.monaco-workbench').waitFor({ timeout: 60000 });
  const app = {
    page, folder, log: () => log,
    sleep: (ms) => page.waitForTimeout(ms),
    async command(title) {
      await page.keyboard.press('F1');
      const input = page.locator('.quick-input-widget input').first();
      await input.waitFor();
      await input.fill('>' + title);
      await page.waitForTimeout(500);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(600);
    },
    async pick(text) {
      const input = page.locator('.quick-input-widget input').first();
      await input.waitFor();
      if (text !== undefined) await input.fill(text);
      await page.waitForTimeout(700);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(600);
    },
    quickOpen: () => page.locator('.quick-input-widget').isVisible(),
    /** Waits for the next quick pick or input box, types, and accepts the first match. */
    async answer(text, { wait = 60000, match } = {}) {
      const input = page.locator('.quick-input-widget input[type="text"], .quick-input-widget input.input').first();
      await input.waitFor({ state: 'visible', timeout: wait });
      if (text !== undefined) await input.fill(text);
      if (match) await page.locator('.quick-input-widget .monaco-list-row', { hasText: match }).first().waitFor({ timeout: wait });
      await page.waitForTimeout(500);
      if (match) await page.locator('.quick-input-widget .monaco-list-row', { hasText: match }).first().click();
      else await page.keyboard.press('Enter');
      await page.waitForTimeout(800);
    },
    async open(file, line) {
      await page.keyboard.press('Control+p');
      await app.answer(file);
      if (line) { await page.keyboard.press('Control+g'); await app.answer(':' + line); }
    },
    quickItems: () => page.locator('.quick-input-widget .monaco-list-row').allInnerTexts(),
    view: (title = 'Solution Explorer') => page.locator(`.split-view-view:has(> .pane > .pane-header[aria-label^="${title}"])`).first(),
    row: (name) => app.view().locator(`[role="treeitem"]`).filter({ has: page.locator(`.label-name`, { hasText: new RegExp(`^${name.replace(/[.()]/g, '\\$&')}$`) }) }).first(),
    /** Opens the Solution Explorer section and gives it the whole side bar. */
    async focusSolution() {
      await app.command('Focus on Solution Explorer View');
      const open = await page.locator(".pane-header[aria-expanded='true']").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
      for (const label of open) {
        if (!label.startsWith("Solution Explorer")) await page.locator(`.pane-header[aria-label="${label}"]`).click();
      }
      await page.waitForTimeout(500);
    },
    async expand(name) {
      const r = app.row(name);
      await r.waitFor({ timeout: 60000 });
      if ((await r.getAttribute('aria-expanded')) === 'false') await r.locator('.monaco-tl-twistie').click();
      await page.waitForTimeout(800);
    },
    rows: () => app.view().locator('[role="treeitem"]').evaluateAll((els) => els.map((e) => `${'  '.repeat(Number(e.getAttribute('aria-level')) - 1)}${e.textContent.trim()}`)),
    notifications: () => page.locator('.notification-list-item-message').allInnerTexts(),
    async shot(name) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, name + '.png') }); },
    async stop() {
      await browser.close();
      try { process.kill(-server.pid, 'SIGTERM'); } catch {}
    },
  };
  return app;
}

export function reinstall() {
  execFileSync(path.join(vs, 'server/bin/codium-server'), ['--server-data-dir', path.join(vs, 'data'), '--extensions-dir', path.join(vs, 'ext'),
    '--install-extension', path.join(root, 'dist/sharp-bench-0.1.0.vsix'), '--force'], { stdio: 'ignore' });
}
