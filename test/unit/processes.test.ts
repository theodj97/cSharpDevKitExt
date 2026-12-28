import { test } from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';

// dotnet.ts only needs the configuration from the editor; give it an empty one.
const load = (Module as any)._load;
(Module as any)._load = function (request: string, ...rest: unknown[]) {
  if (request === 'vscode') return { workspace: { getConfiguration: () => ({ get: (_: string, d?: unknown) => d }) }, l10n: { t: (s: string) => s } };
  return load.call(this, request, ...rest);
};

test('closing the extension kills what it started', async () => {
  const { run, killAll } = await import('../../src/dotnet');
  const started = Date.now();
  const child = run(['-e', 'setTimeout(() => {}, 60000)'], { exe: process.execPath, quiet: true });
  setTimeout(killAll, 200);
  const r = await child;
  assert.notEqual(r.code, 0);
  assert.ok(Date.now() - started < 10000);
});
