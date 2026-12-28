import { start, copyFixture } from './harness.mjs';
const app = await start(copyFixture());
const p = app.page;
try {
  await app.sleep(30000);
  await app.command('Testing: Focus on Test Explorer View');
  await app.sleep(2000);
  await app.command('Test: Run All Tests');
  await app.sleep(45000);
  console.log((await p.locator('[role="treeitem"]').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')))).join('\n'));
  console.log('notifications', await app.notifications());
  await app.shot('02-tests');
} catch (e) { console.log(e.message); await app.shot('02-fail'); } finally { await app.stop(); }
