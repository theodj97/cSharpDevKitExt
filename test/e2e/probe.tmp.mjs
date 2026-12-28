import { start, copyFixture } from './harness.mjs';
const app = await start(copyFixture(process.env.FX || 'demo'));
const p = app.page;
const openAt = async (file, line) => {
  await p.keyboard.press('Control+p'); await app.pick(file);
  await p.keyboard.press('Control+g'); await app.pick(':' + line);
};
try {
  await app.sleep(30000);
  await openAt('Program.cs App', 6);
  await p.keyboard.press('F9'); await app.sleep(500);
  await p.keyboard.press('F5'); await app.sleep(3000);
  console.log('quick', await app.quickItems());
  await app.shot('03-f5-pick');
  if ((await app.quickItems()).length) await p.locator('.quick-input-widget .monaco-list-row').first().click();
  await app.sleep(4000); console.log('quick after', await app.quickItems());
  if ((await app.quickItems()).length) await p.locator('.quick-input-widget .monaco-list-row').first().click();
  await app.sleep(20000);
  await app.shot('03-f5');
  console.log('notifications', await app.notifications());
  await p.keyboard.press('Shift+F5'); await app.sleep(2000);
} catch (e) { console.log(e.message); await app.shot('03-fail'); } finally { await app.stop(); }
