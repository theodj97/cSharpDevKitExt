import { start, copyFixture } from './harness.mjs';
const app = await start(copyFixture());
try {
  await app.sleep(15000);
  await app.expand('Demo');
  await app.expand('src');
  await app.expand('App');
  await app.expand('Dependencies');
  await app.expand('Packages');
  console.log((await app.rows()).join('\n'));
  console.log('notifications', await app.notifications());
  await app.shot('01-tree');
} finally { await app.stop(); }
