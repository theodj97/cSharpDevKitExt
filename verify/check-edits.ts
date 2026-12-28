// Random sequences of the extension's own solution edits on a copy of the fixture, with the real dotnet CLI.
// Checks after every step: no source file disappeared, the parser agrees with `dotnet sln list`,
// references agree with MSBuild, and nothing in src/ deletes a file outside temporary result folders.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseSolution } from '../src/solution';
import * as edits from '../src/edits';
import { insertItem } from '../src/text';

const SEED = Number(process.env.SEED ?? 1), STEPS = Number(process.env.STEPS ?? 40);
let state = SEED;
const rand = (n: number) => { state = (state * 48271) % 2147483647; return state % n; };
const pick = <T>(a: T[]) => a[rand(a.length)];

const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  /^(bin|obj)$/.test(e.name) ? [] : e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]);

test(`solution edits keep sources and stay consistent (seed ${SEED}, ${STEPS} steps)`, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sharpbench-verify-'));
  fs.cpSync('fixtures/demo', dir, { recursive: true, filter: (s) => !/[\\/](bin|obj)$/.test(s) });
  const dotnet = (args: string[]) => execFileSync('dotnet', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DOTNET_CLI_UI_LANGUAGE: 'en' } });
  const sources = files(dir);
  const projects = sources.filter((f) => f.endsWith('.csproj'));
  const solutions = [path.join(dir, 'Demo.slnx'), path.join(dir, 'DemoClassic.sln')];
  const refs = (p: string): string[] => JSON.parse(dotnet(['msbuild', p, '-getItem:ProjectReference'])).Items.ProjectReference
    .map((i: any) => path.resolve(path.dirname(p), i.Identity.replace(/\\/g, '/')));
  fs.writeFileSync(path.join(dir, 'Shared.cs'), '// linked\n');
  const done: Record<string, number> = {};
  for (let step = 0; step < STEPS; step++) {
    const sln = pick(solutions), project = pick(projects);
    const listed = parseSolution(sln).projects;
    const op = pick(['add', 'remove', 'addRef', 'removeRef', 'link']);
    if (op === 'add' && !listed.some((p) => p.path === project)) dotnet(edits.addToSolution(sln, [project]));
    else if (op === 'remove' && edits.canRemoveProject(listed, project)) dotnet(edits.removeFromSolution(sln, project));
    else if (op === 'addRef') {
      // Only Lib is referenced, so no sequence can make a reference cycle.
      const lib = projects.find((p) => p.endsWith('Lib.csproj'))!;
      if (project === lib || refs(project).includes(lib)) continue;
      dotnet(edits.addReferences(project, [lib]));
      assert.ok(refs(project).includes(lib), `step ${step}: reference was not added to ${project}`);
    } else if (op === 'removeRef') {
      const have = refs(project);
      if (!have.length) continue;
      const gone = pick(have);
      dotnet(edits.removeReferences(project, [gone]));
      assert.ok(!refs(project).includes(gone), `step ${step}: reference was not removed from ${project}`);
    } else if (op === 'link') {
      const before = fs.readFileSync(project, 'utf8');
      if (before.includes('Shared.cs')) continue;
      const after = insertItem(before, 'None', path.relative(path.dirname(project), path.join(dir, 'Shared.cs')), 'Shared.cs');
      fs.writeFileSync(project, after);
      refs(project); // MSBuild still loads it
    } else continue;
    done[op] = (done[op] ?? 0) + 1;
    for (const f of sources) assert.ok(fs.existsSync(f), `step ${step} (${op}): source file deleted: ${path.relative(dir, f)}`);
    const parsed = parseSolution(sln).projects.map((p) => path.relative(dir, p.path)).sort();
    const cli = dotnet(['sln', sln, 'list']).split('\n').map((l) => l.trim().replace(/\\/g, '/')).filter((l) => l.endsWith('.csproj')).sort();
    assert.deepEqual(parsed, cli, `step ${step} (${op}): parser and dotnet sln list differ for ${path.basename(sln)}`);
  }
  console.log('operations run:', JSON.stringify(done));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the extension deletes files only inside its own temporary folders', () => {
  const allowed = ["fs.rmSync(list, { force: true })", "fs.rmSync(results, { recursive: true, force: true })"];
  for (const f of files('src')) {
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (/\b(rmSync|rm\(|unlink|rmdir|workspace\.fs\.delete|deleteFile)\b/.test(line)) {
        assert.ok(allowed.some((a) => line.includes(a)), `${f} deletes a file: ${line.trim()}`);
      }
    }
  }
});
