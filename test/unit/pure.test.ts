import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseSolution, parseSln, parseSlnx } from '../../src/solution';
import { discoverTests, classFqn } from '../../src/tests/discover';
import { parseTrx, testFilter, parseCobertura, failureLocation } from '../../src/tests/results';
import { parseTemplates, validName, insertItem } from '../../src/text';
import { parseLaunchSettings, splitArgs } from '../../src/launch';
import { completionContext } from '../../src/msbuildContext';
import { compareVersions, parseVulnerable, parsePackageSearch } from '../../src/nugetParse';
import { addFolder, removeFolder, renameFolder } from '../../src/solutionFolders';
import { candidates } from '../../src/candidates';

const demo = path.resolve('fixtures/demo');
const names = (s: { projects: { path: string; folder: string }[] }) => s.projects.map((p) => `${p.folder}:${path.relative(demo, p.path)}`).sort();

test('.sln and .slnx of the same content give the same projects and folders', () => {
  const a = parseSolution(path.join(demo, 'Demo.slnx'));
  const b = parseSolution(path.join(demo, 'DemoClassic.sln'));
  assert.equal(a.projects.length, 6);
  assert.deepEqual(a.projects.map((p) => p.path).sort(), b.projects.map((p) => p.path).sort());
  assert.deepEqual(a.folders.sort(), ['src', 'tests']);
});

test('.slnf keeps only the listed projects', () => {
  const files: Record<string, string> = {
    '/r/f.slnf': JSON.stringify({ solution: { path: 'all.slnx', projects: ['b\\B.csproj'] } }),
    '/r/all.slnx': '<Solution><Folder Name="/x/"><Project Path="a/A.csproj"/></Folder><Project Path="b/B.csproj"/></Solution>',
  };
  const s = parseSolution('/r/f.slnf', (f) => files[f]);
  assert.deepEqual(s.projects.map((p) => p.path), ['/r/b/B.csproj']);
  assert.deepEqual(s.folders, []);
});

test('nested solution folders in .sln', () => {
  const P = (type: string, name: string, rel: string, id: string) => `Project("{${type}}") = "${name}", "${rel}", "{${id}}"\nEndProject\n`;
  const F = '2150E333-8FDC-42A3-9474-1A3956D46DE8';
  const text = P(F, 'a', 'a', '1') + P(F, 'b', 'b', '2') + P('9A19103F-16F7-4668-BE54-9A1E7A4F7556', 'P', 'p\\P.csproj', '3') +
    'Global\n\tGlobalSection(NestedProjects) = preSolution\n\t\t{2} = {1}\n\t\t{3} = {2}\n\tEndGlobalSection\nEndGlobal\n';
  const s = parseSln('/r/x.sln', text);
  assert.equal(s.projects[0].folder, 'a/b');
  assert.deepEqual(s.configurations, ['Debug', 'Release']);
});

test('a file that is not a solution is rejected', () => {
  assert.throws(() => parseSlnx('/r/x.slnx', '<Project/>'));
});

test('discovery finds the fixture tests in all three frameworks', () => {
  for (const [p, ns] of [['App.XTests', 'App.XTests'], ['App.NTests', 'App.NTests'], ['App.MTests', 'App.MTests']]) {
    const found = discoverTests(fs.readFileSync(path.join(demo, 'tests', p, 'CalculatorTests.cs'), 'utf8'));
    assert.deepEqual(found.map((t) => t.method), ['Adds', 'FailsOnPurpose', 'Skipped', 'Divides'], p);
    assert.equal(classFqn(found[0]), `${ns}.CalculatorTests`);
    assert.equal(found[3].theory, true);
  }
});

test('discovery ignores comments, strings and non-test methods, and follows nesting', () => {
  const src = `
namespace A.B {
  // [Fact] public void InComment() {}
  public class Outer {
    const string S = "[Fact] void InString() {}";
    public void Helper() { var x = new[] { 1 }; }
    public class Inner : Base<int> {
      [Fact(DisplayName = "x (y)"), Trait("a", "b")]
      public async Task<List<int>> Real() { await Task.Yield(); return null; }
    }
    [Test] public void Arrow() => Assert.Pass();
    public void AfterArrow() { }
  }
}`;
  const found = discoverTests(src);
  assert.deepEqual(found.map((t) => `${classFqn(t)}.${t.method}`), ['A.B.Outer+Inner.Real', 'A.B.Outer.Arrow']);
});

test('TRX results map to class.method for xunit, nunit and theories', () => {
  const unit = (id: string, cls: string, name: string) => `<UnitTest id="${id}" name="${name}"><TestMethod className="${cls}" name="${name}"/></UnitTest>`;
  const res = (id: string, name: string, outcome: string, extra = '') => `<UnitTestResult testId="${id}" testName="${name}" outcome="${outcome}" duration="00:00:00.5000000">${extra}</UnitTestResult>`;
  const xml = `<TestRun><Results>${res('1', 'N.C.M(a: 1)', 'Passed')}${res('2', 'F', 'Failed', '<Output><ErrorInfo><Message>no &lt;5&gt;</Message><StackTrace>at N.C.F() in /x/C.cs:line 12</StackTrace></ErrorInfo></Output>')}${res('3', 'S', 'NotExecuted')}</Results><TestDefinitions>${unit('1', 'N.C', 'M')}${unit('2', 'N.C', 'F')}${unit('3', 'N.C', 'N.C.S')}</TestDefinitions></TestRun>`;
  const r = parseTrx(xml);
  assert.deepEqual(r.map((x) => [x.fqn, x.outcome]), [['N.C.M', 'passed'], ['N.C.F', 'failed'], ['N.C.S', 'skipped']]);
  assert.equal(r[1].message, 'no <5>');
  assert.equal(r[0].duration, 500);
  assert.deepEqual(failureLocation(r[1].stack), { file: '/x/C.cs', line: 12 });
});

test('test filter does not match a method with a longer name and escapes operators', () => {
  assert.equal(testFilter([], ['N.C.Add']), 'FullyQualifiedName=N.C.Add');
  assert.equal(testFilter(['N.C'], []), 'FullyQualifiedName~N.C.');
  assert.equal(testFilter([], [], ['N.Fx', 'N.Fx']), 'FullyQualifiedName~N.Fx');
});

test('cobertura gives hits per line', () => {
  const [f] = parseCobertura('<coverage><sources><source>/root/</source></sources><packages><package><classes><class filename="a.cs"><lines><line number="1" hits="2"/><line number="2" hits="0"/></lines></class></classes></package></packages></coverage>');
  assert.equal(f.file, '/root/a.cs');
  assert.deepEqual([...f.lines], [[1, 2], [2, 0]]);
});

test('dotnet new list table', () => {
  const out = 'These templates matched:\n\nTemplate Name     Short Name      Language  Tags\n----------------  --------------  --------  -------\nConsole App       console         [C#],F#   Common\nSolution File     sln,solution              Solution\n';
  assert.deepEqual(parseTemplates(out).map((t) => [t.name, t.shortName, t.tags]), [['Console App', 'console', 'Common'], ['Solution File', 'sln', 'Solution']]);
});

test('names that would escape the folder are refused', () => {
  for (const bad of ['', '../x', 'a/b', '.hidden', '-n', 'x.']) assert.ok(validName(bad), bad);
  assert.equal(validName('My.App_2'), undefined);
});

test('adding a linked file keeps the rest of the project file', () => {
  const xml = '<Project Sdk="x">\r\n  <PropertyGroup/>\r\n</Project>\r\n';
  const out = insertItem(xml, 'Compile', '..\\S&T.cs', 'S&T.cs');
  assert.ok(out.startsWith('<Project Sdk="x">\r\n  <PropertyGroup/>\r\n'));
  assert.ok(out.includes('<Compile Include="..\\S&amp;T.cs" Link="S&amp;T.cs" />'));
  assert.throws(() => insertItem('<Project Sdk="x" />', 'Compile', 'a', 'a'));
});

test('launchSettings with comments, a URL and quoted arguments', () => {
  const [p] = parseLaunchSettings('\uFEFF{ // c\n "profiles": { "http": { "commandName": "Project", "applicationUrl": "http://localhost:1;http://x", "commandLineArgs": "a \\"b c\\"", }, "iis": { "commandName": "IISExpress" } } }');
  assert.deepEqual(p.args, ['a', 'b c']);
  assert.equal(p.env.ASPNETCORE_URLS, 'http://localhost:1;http://x');
  assert.equal(p.url, 'http://localhost:1');
  assert.deepEqual(splitArgs('  "" x '), ['', 'x']);
  assert.deepEqual(splitArgs('say \\"hi\\" c:\\dir'), ['say', '"hi"', 'c:\\dir']);
  assert.deepEqual(splitArgs('\\"'), ['"']);
  const more = parseLaunchSettings('{"profiles":{"e":{"commandName":"Executable","executablePath":"x"},"n":{"commandName":"Project"}}}');
  assert.deepEqual(more.map((x) => x.name), ['e', 'n']);
  assert.equal(more[1].env.ASPNETCORE_URLS, undefined);
  assert.equal(more[1].launchBrowser, false);
});

test('completion context in project files', () => {
  assert.deepEqual(completionContext('<Project>\n <ItemGroup>\n  <PackageReference Include="New', '" />'), { kind: 'packageName', typed: 'New', parent: 'ItemGroup' });
  assert.equal(completionContext('<PackageReference Include="Serilog" Version="', '" />')?.package, 'Serilog');
  assert.equal(completionContext('<PackageReference Version="', '" Include="Serilog" />')?.package, 'Serilog');
  assert.deepEqual(completionContext('<Project>\n <PropertyGroup>\n <Nullable>enable</Nullable>\n <Targ', ''), { kind: 'element', typed: 'Targ', parent: 'PropertyGroup' });
  assert.equal(completionContext('<Project>\n text', ''), undefined);
});

test('NuGet JSON and version order', () => {
  assert.deepEqual(['1.9.0', '1.10.0', '2.0.0-rc.1', '2.0.0', '2.0.0-beta'].sort(compareVersions), ['1.9.0', '1.10.0', '2.0.0-beta', '2.0.0-rc.1', '2.0.0']);
  assert.deepEqual([...parseVulnerable('{"projects":[{"frameworks":[{"topLevelPackages":[{"id":"A","vulnerabilities":[{}]},{"id":"B"}]}]}]}')], ['a']);
  assert.equal(parsePackageSearch('warn\n{"searchResult":[{"sourceName":"s","packages":[{"id":"A","version":"1.0.0"}]}]}')[0].version, '1.0.0');
});

test('a search that fails on every source is an error, not an empty result', () => {
  const bad = { sourceName: 'dead', problems: [{ text: 'Unable to load the service index', problemType: 'Error' }], packages: [] };
  assert.throws(() => parsePackageSearch(JSON.stringify({ searchResult: [bad] })), /service index/);
  const good = { sourceName: 'ok', packages: [{ id: 'A', latestVersion: '1.0.0' }] };
  assert.equal(parsePackageSearch(JSON.stringify({ searchResult: [bad, good] })).length, 1);
  assert.equal(parsePackageSearch('{"searchResult":[{"sourceName":"ok","packages":[]}]}').length, 0);
});

test('abstract classes list nothing; their concrete neighbours and nested classes do', () => {
  const src = `public abstract class Base { [Fact] public void FromBase() {} public class In { [Fact] public void Nested() {} } }
public class Derived : Base { [Fact] public void Own() {} public abstract void M(); [Fact] public void Second() {} }`;
  assert.deepEqual(discoverTests(src).map((t) => t.method), ['Nested', 'Own', 'Second']);
});

test('discovery handles file-scoped namespaces, records, structs, generic constraints and indexers', () => {
  const src = `namespace N.M;
public record class R { [Fact] public void InRecordClass() {} }
public record struct S { [Fact] public void InRecordStruct() {} }
public struct T { [Fact] public void InStruct() {} }
public record U(int A) { [Theory] [InlineData(1)] public void InRecord<TValue>(int a) where TValue : class, new() {} }
public class V<TItem> where TItem : struct {
  public int[] Values = new int[2];
  public int this[int i] { get => Values[i]; }
  [Fact, System.Obsolete] public void After() {}
  [Xunit.Fact] public void Qualified() {}
}
public class W { public void NotATest() {} }`;
  assert.deepEqual(discoverTests(src).map((t) => [classFqn(t), t.method, t.line, t.theory]), [
    ['N.M.R', 'InRecordClass', 1, false], ['N.M.S', 'InRecordStruct', 2, false], ['N.M.T', 'InStruct', 3, false],
    ['N.M.U', 'InRecord', 4, true], ['N.M.V', 'After', 8, false], ['N.M.V', 'Qualified', 9, false],
  ]);
});

test('loose solution files are listed under their folder in .sln and .slnx', () => {
  const x = parseSlnx('/r/x.slnx', '<Solution><Folder Name="/Items/"><File Path="README.md"/></Folder></Solution>');
  assert.deepEqual(x.files, [{ path: '/r/README.md', folder: 'Items' }]);
  const s = parseSln('/r/x.sln', 'Project("{2150E333-8FDC-42A3-9474-1A3956D46DE8}") = "Items", "Items", "{9}"\n\tProjectSection(SolutionItems) = preProject\n\t\tREADME.md = README.md\n\t\tdir\\a.txt = dir\\a.txt\n\tEndProjectSection\nEndProject\n');
  assert.deepEqual(s.files, [{ path: '/r/README.md', folder: 'Items' }, { path: '/r/dir/a.txt', folder: 'Items' }]);
});

const SLNX = '<Solution>\r\n  <Folder Name="/src/">\r\n    <Project Path="src/A/A.csproj" />\r\n  </Folder>\r\n  <Folder Name="/src/tools/">\r\n    <Project Path="t/T.csproj" />\r\n  </Folder>\r\n  <Folder Name="/srcx/" />\r\n  <Project Path="B/B.csproj" />\r\n</Solution>\r\n';
const folderOf = (s: { projects: { path: string; folder: string }[] }) => s.projects.map((p) => `${p.folder}:${path.basename(p.path)}`).sort();

test('.slnx solution folders: create, rename and remove keep everything else', () => {
  const added = addFolder('/r/x.slnx', SLNX, 'src', 'R&D', 'id');
  assert.ok(added.includes('  <Folder Name="/src/R&amp;D/" />\r\n</Solution>'));
  assert.ok(parseSlnx('/r/x.slnx', added).folders.includes('src/R&D'));
  const renamed = renameFolder('/r/x.slnx', SLNX, 'src', 'code');
  assert.deepEqual(folderOf(parseSlnx('/r/x.slnx', renamed)), [':B.csproj', 'code/tools:T.csproj', 'code:A.csproj']);
  assert.ok(renamed.includes('<Folder Name="/srcx/" />'), 'a folder that only starts the same is not renamed');
  const removed = removeFolder('/r/x.slnx', SLNX, 'src');
  assert.equal(removed, '<Solution>\r\n  <Folder Name="/srcx/" />\r\n  <Project Path="B/B.csproj" />\r\n</Solution>\r\n');
  assert.ok(addFolder('/r/x.slnx', '<Solution />', '', 'a', 'id').includes('<Folder Name="/a/" />'));
});

test('solution folders refuse a taken name and a folder that is gone', () => {
  assert.throws(() => addFolder('/r/x.slnx', SLNX, '', 'SRC', 'id'), { reason: 'exists' });
  assert.throws(() => renameFolder('/r/x.slnx', SLNX, 'srcx', 'src'), { reason: 'exists' });
  assert.throws(() => removeFolder('/r/x.slnx', SLNX, 'nothing'), { reason: 'missing' });
  assert.ok(renameFolder('/r/x.slnx', SLNX, 'src', 'SRC').includes('/SRC/tools/'), 'only changing the case is allowed');
});

test('.sln solution folders: create, rename and remove', () => {
  const text = fs.readFileSync(path.join(demo, 'DemoClassic.sln'), 'utf8').replace(/\r?\n/g, '\r\n');
  const file = path.join(demo, 'DemoClassic.sln');
  const added = addFolder(file, text, 'src', 'tools', 'aaaaaaaa-0000-0000-0000-000000000001');
  assert.ok(parseSln(file, added).folders.includes('src/tools'));
  assert.ok(!/[^\r]\n/.test(added), 'line endings stay CRLF');
  assert.deepEqual(folderOf(parseSln(file, renameFolder(file, added, 'src', 'code'))).filter((p) => p.startsWith('code')).length, 3);
  const removed = removeFolder(file, added, 'src');
  const after = parseSln(file, removed);
  assert.deepEqual(after.folders, ['tests']);
  assert.equal(after.projects.length, 3);
  assert.ok(!/438CF6F6|845FC69D|1A5538AA|827E0CD3|AAAAAAAA/i.test(removed), 'no line about a removed entry stays');
  const flat = 'Microsoft Visual Studio Solution File, Format Version 12.00\nGlobal\nEndGlobal\n';
  const one = addFolder('/r/y.sln', flat, '', 'a', 'bbbbbbbb-0000-0000-0000-000000000001');
  const two = addFolder('/r/y.sln', one, 'a', 'b', 'bbbbbbbb-0000-0000-0000-000000000002');
  assert.deepEqual(parseSln('/r/y.sln', two).folders.sort(), ['a', 'a/b']);
});

test('the C# extension that fits the editor comes first', () => {
  assert.equal(candidates('Visual Studio Code')[0], 'ms-dotnettools.csharp');
  assert.equal(candidates('VSCodium')[0], 'muhammad-sammy.csharp');
  assert.equal(candidates('Cursor')[0], 'muhammad-sammy.csharp');
});

test('removing a .slnx folder drops the build dependencies on the projects that leave with it', () => {
  const text = `<Solution>
  <Folder Name="/a/">
    <Project Path="src/Lib/Lib.csproj" />
  </Folder>
  <Project Path="App/App.csproj">
    <BuildDependency Project="src\\Lib\\Lib.csproj" />
  </Project>
</Solution>
`;
  const out = removeFolder('/r/x.slnx', text, 'a');
  assert.ok(!out.includes('Lib.csproj'), out);
  assert.ok(out.includes('<Project Path="App/App.csproj">\n  </Project>'), out);
});

test('.slnx folder edits leave comments alone and read either quote', () => {
  const text = `<Solution>
  <!-- <Folder Name="/a/"> </Folder> </Solution> -->
  <Folder Name = '/a/'>
    <!-- </Folder> -->
    <Project Path="x.csproj" />
  </Folder>
</Solution>
`;
  const comment = '  <!-- <Folder Name="/a/"> </Folder> </Solution> -->\n';
  assert.equal(removeFolder('/r/x.slnx', text, 'a'), `<Solution>\n${comment}</Solution>\n`);
  const renamed = renameFolder('/r/x.slnx', text, 'a', 'b');
  assert.ok(renamed.includes(comment) && renamed.includes('<Folder Name="/b/">\n    <!-- </Folder> -->'), renamed);
  assert.ok(addFolder('/r/x.slnx', text, '', 'c', 'id').endsWith('  </Folder>\n  <Folder Name="/c/" />\n</Solution>\n'));
});

test('names that dotnet or Windows refuse are refused', () => {
  for (const bad of ['aux', 'CON', 'nul.txt', 'com1', 'LPT9', 'clock$', 'a\u0085b', 'x'.repeat(201)]) assert.ok(validName(bad), bad);
  for (const good of ['auxiliary', 'console', 'com', 'R&D', 'x'.repeat(200)]) assert.equal(validName(good), undefined, good);
});
