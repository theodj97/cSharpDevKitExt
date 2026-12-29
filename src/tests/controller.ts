import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawn } from 'node:child_process';
import { Workspace } from '../state';
import { ProjectModel } from '../project';
import { dotnetEnv, dotnetPath, installedRuntimeMajors, killTree, run as runDotnet, trace, track } from '../dotnet';
import { classFqn, discoverTests, SourceTest } from './discover';
import { failureLocation, parseCobertura, parseTrx, testFilter, TrxResult } from './results';
import { t } from '../ui';

type Kind = 'project' | 'namespace' | 'class' | 'method';
interface Data { kind: Kind; project: string; fqn: string; loose?: boolean }

const setting = <T>(key: string, fallback: T) => vscode.workspace.getConfiguration('dotnet').get<T>(key, fallback);

export class Tests {
  readonly controller = vscode.tests.createTestController('sharpbench', 'C# (Sharp Bench)');
  private data = new WeakMap<vscode.TestItem, Data>();
  private coverage = new WeakMap<vscode.FileCoverage, Map<number, number>>();
  lastReport: string | undefined;
  private generation = 0;
  private refreshing: Promise<void> | undefined;

  constructor(private ws: Workspace) {
    const c = this.controller;
    c.refreshHandler = () => this.refresh(true);
    c.resolveHandler = async (item) => { if (!item) await (this.refreshing ?? this.refresh()); };
    const profile = c.createRunProfile(t('Run'), vscode.TestRunProfileKind.Run, (r, tk) => this.run(r, tk, 'run'), true);
    const debug = c.createRunProfile(t('Debug'), vscode.TestRunProfileKind.Debug, (r, tk) => this.run(r, tk, 'debug'), true);
    const cover = c.createRunProfile(t('Run with Coverage'), vscode.TestRunProfileKind.Coverage, (r, tk) => this.run(r, tk, 'coverage'), true);
    cover.loadDetailedCoverage = async (_run, file) =>
      [...(this.coverage.get(file) ?? [])].map(([line, hits]) => new vscode.StatementCoverage(hits, new vscode.Position(line - 1, 0)));
    ws.context.subscriptions.push(c, profile, debug, cover, ws.onDidChange(() => void this.refresh()));

    this.codeLenses({ run: profile, debug });

    const watcher = vscode.workspace.createFileSystemWatcher('**/*.cs');
    let timer: NodeJS.Timeout | undefined;
    const later = (u: vscode.Uri) => {
      if (/[\\/](bin|obj)[\\/]/.test(u.fsPath)) return;
      clearTimeout(timer);
      timer = setTimeout(() => void this.refresh(), 800);
    };
    watcher.onDidChange(later); watcher.onDidCreate(later); watcher.onDidDelete(later);
    ws.context.subscriptions.push(watcher);
  }

  /** "Run Test | Debug Test" above the code. The C# extension's own links fail with its Roslyn server. */
  private codeLenses(profiles: Record<'run' | 'debug', vscode.TestRunProfile>) {
    const changed = new vscode.EventEmitter<void>();
    const on = () => vscode.workspace.getConfiguration('sharpbench').get('testCodeLens', true);
    const links = new Map<string, string>();
    // One command per link and no arguments: VS Code drops a link's arguments when it redraws, and the click then fails.
    const link = (uri: vscode.Uri, fqn: string, whole: boolean, mode: 'run' | 'debug') => {
      const key = [uri.toString(), fqn, whole, mode].join('|');
      let id = links.get(key);
      if (!id) {
        links.set(key, (id = `sharpbench.testLink.${links.size}`));
        this.ws.context.subscriptions.push(vscode.commands.registerCommand(id, () => this.runLink(uri, fqn, whole, mode, profiles[mode])));
      }
      return id;
    };
    this.ws.context.subscriptions.push(changed,
      vscode.workspace.onDidChangeConfiguration((e) => { if (e.affectsConfiguration('sharpbench.testCodeLens')) changed.fire(); }),
      this.ws.onDidChange(() => changed.fire()),
      vscode.languages.registerCodeLensProvider({ language: 'csharp', scheme: 'file' }, {
        onDidChangeCodeLenses: changed.event,
        provideCodeLenses: async (document) => {
          await this.ws.initialize();
          const project = this.ws.projectOf(document.uri.fsPath);
          if (!on() || !project || !(await this.ws.project(project)).isTest) return [];
          const at = new Map<number, { fqn: string; whole: boolean }>();
          for (const x of discoverTests(document.getText())) {
            at.set(x.line, { fqn: `${classFqn(x)}.${x.method}`, whole: false });
            if (x.classLine !== undefined) at.set(x.classLine, { fqn: classFqn(x), whole: true });
          }
          return [...at].flatMap(([line, { fqn, whole }]) => (['run', 'debug'] as const).map((mode, i) => new vscode.CodeLens(new vscode.Range(line, 0, line, 0), {
            title: whole ? [t('Run All Tests'), t('Debug All Tests')][i] : [t('Run Test'), t('Debug Test')][i],
            command: link(document.uri, fqn, whole, mode),
          })));
        },
      }));
  }

  /** Runs the test a link names, wherever it sits now: unsaved lines move it, and a partial class has several files. */
  private async runLink(uri: vscode.Uri, fqn: string, whole: boolean, mode: 'run' | 'debug', profile: vscode.TestRunProfile) {
    await (await vscode.workspace.openTextDocument(uri)).save();
    await this.refresh();
    const project = this.ws.projectOf(uri.fsPath);
    let found: vscode.TestItem | undefined;
    const look = (i: vscode.TestItem) => {
      const d = this.data.get(i);
      if (d?.fqn === fqn && d.kind === (whole ? 'class' : 'method')) found = i;
      else i.children.forEach(look);
    };
    const root = project && this.controller.items.get(project);
    if (root) look(root);
    if (!found) return void vscode.window.showWarningMessage(t('No test matched this name. Run its class or project.'));
    const source = new vscode.CancellationTokenSource();
    try { await this.run(new vscode.TestRunRequest([found], undefined, profile), source.token, mode); }
    finally { source.dispose(); }
  }

  private make(id: string, label: string, data: Data, uri?: vscode.Uri): vscode.TestItem {
    const item = this.controller.createTestItem(id, label, uri);
    this.data.set(item, data);
    return item;
  }

  refresh(build = false): Promise<void> {
    const g = ++this.generation;
    return (this.refreshing = this.discover(g, build).catch((e) => trace(`Test discovery failed: ${e.message}`)));
  }

  private async discover(g: number, build: boolean) {
    await this.ws.initialize();
    const fromSource = setting('testWindow.discoverTestsFromSource', true);
    const roots: vscode.TestItem[] = [];
    for (const m of (await this.ws.projects()).filter((p) => p.isTest)) {
      const root = this.make(m.file, m.name, { kind: 'project', project: m.file, fqn: '' }, vscode.Uri.file(m.file));
      let found: (SourceTest & { file?: string })[] = [];
      if (fromSource) {
        for (const f of m.files) {
          if (!/\.cs$/i.test(f.path)) continue;
          try { found.push(...discoverTests(fs.readFileSync(f.path, 'utf8')).map((x) => ({ ...x, file: f.path }))); } catch { /* unreadable file */ }
        }
      } else found = await this.fromAssembly(m, build);
      for (const x of found) this.add(root, x);
      // Tests only a run could name stay listed, or their failures would vanish on the next save.
      for (const fqn of this.remembered(m.file)) this.add(root, fromFqn(fqn));
      // Listed even when empty: a run adds the tests that only show up in its results.
      roots.push(root);
    }
    if (g === this.generation) this.controller.items.replace(roots);
  }

  private add(root: vscode.TestItem, x: SourceTest & { file?: string }): vscode.TestItem {
    const project = this.data.get(root)!.project;
    const cls = classFqn(x);
    const ns = x.namespace || t('(global)');
    let nsItem = root.children.get(`${project}|${ns}`);
    if (!nsItem) root.children.add((nsItem = this.make(`${project}|${ns}`, ns, { kind: 'namespace', project, fqn: x.namespace })));
    const uri = x.file ? vscode.Uri.file(x.file) : undefined;
    let clsItem = nsItem.children.get(`${project}|${cls}`);
    if (!clsItem) {
      nsItem.children.add((clsItem = this.make(`${project}|${cls}`, x.classes.join('.'), { kind: 'class', project, fqn: cls, loose: x.fixtureArgs }, uri)));
      if (uri && x.classLine !== undefined) clsItem.range = new vscode.Range(x.classLine, 0, x.classLine, 0);
    }
    let item = clsItem.children.get(`${project}|${cls}.${x.method}`);
    if (!item) {
      item = this.make(`${project}|${cls}.${x.method}`, x.method, { kind: 'method', project, fqn: `${cls}.${x.method}`, loose: x.fixtureArgs }, uri);
      if (uri) item.range = new vscode.Range(x.line, 0, x.line, 0);
      clsItem.children.add(item);
    }
    return item;
  }

  private remembered(project: string): string[] {
    return this.ws.context.workspaceState.get<string[]>(`unlisted:${project}`, []);
  }

  private forget(project: string, fqn: string) {
    this.controller.items.get(project)?.children.forEach((ns) => ns.children.forEach((cls) => {
      cls.children.delete(`${project}|${fqn}`);
      if (!cls.children.size) ns.children.delete(cls.id);
    }));
  }

  /** A whole run says what still exists; a partial one can only add to what is known. */
  private async remember(project: string, added: vscode.TestItem[], results: TrxResult[], whole: boolean) {
    const reported = new Set(results.map((r) => r.fqn));
    const known = this.remembered(project);
    const before = known.filter((fqn) => !whole || reported.has(fqn));
    for (const gone of known.filter((fqn) => !before.includes(fqn))) this.forget(project, gone);
    await this.ws.context.workspaceState.update(`unlisted:${project}`, [...new Set([...before, ...added.map((i) => this.data.get(i)!.fqn)])]);
  }

  /** Items for results that discovery could not see (inherited or generated tests), so no failure goes unshown. */
  private unlisted(testRun: vscode.TestRun, project: string, results: TrxResult[]): vscode.TestItem[] {
    const root = this.controller.items.get(project);
    if (!root) return [];
    const known = new Set<string>();
    const all: vscode.TestItem[] = [];
    this.methods(root, new Set(), all);
    for (const i of all) known.add(this.data.get(i)!.fqn);
    return [...new Set(results.map((r) => r.fqn))].filter((fqn) => !known.has(fqn)).map((fqn) => {
      const item = this.add(root, fromFqn(fqn));
      testRun.started(item);
      return item;
    });
  }

  /** Discovery from the built assembly, used when source discovery is turned off. */
  private async fromAssembly(m: ProjectModel, build: boolean): Promise<SourceTest[]> {
    if (build) await runDotnet(['build', m.file, '-c', this.ws.configuration], { cwd: m.dir, exe: dotnetPath(true) });
    if (!fs.existsSync(m.targetPath)) return [];
    const list = path.join(os.tmpdir(), `sharpbench-list-${process.pid}-${m.name}.txt`);
    await runDotnet(['vstest', m.targetPath, '--ListFullyQualifiedTests', `--ListTestsTargetPath:${list}`], { cwd: m.dir, exe: dotnetPath(true) });
    if (!fs.existsSync(list)) return [];
    const names = [...new Set(fs.readFileSync(list, 'utf8').split(/\r?\n/).filter(Boolean).map((n) => n.split('(')[0]))];
    fs.rmSync(list, { force: true });
    return names.map((n) => {
      const parts = n.split('.');
      const method = parts.pop()!, cls = parts.pop() ?? '';
      return { namespace: parts.join('.'), classes: cls.split('+'), method, line: 0, theory: false };
    });
  }

  private methods(item: vscode.TestItem, excluded: Set<vscode.TestItem>, out: vscode.TestItem[]) {
    if (excluded.has(item)) return;
    if (this.data.get(item)?.kind === 'method') out.push(item);
    item.children.forEach((c) => this.methods(c, excluded, out));
  }

  private async run(request: vscode.TestRunRequest, token: vscode.CancellationToken, mode: 'run' | 'debug' | 'coverage') {
    await (this.refreshing ?? this.refresh());
    const excluded = new Set(request.exclude ?? []);
    const chosen: vscode.TestItem[] = [];
    if (request.include) chosen.push(...request.include);
    else this.controller.items.forEach((i) => chosen.push(i));
    const byProject = new Map<string, vscode.TestItem[]>();
    for (const item of chosen) {
      const d = this.data.get(item);
      if (d) byProject.set(d.project, [...(byProject.get(d.project) ?? []), item]);
    }
    const testRun = this.controller.createTestRun(request);
    const stop = new vscode.CancellationTokenSource();
    const stops = [token, testRun.token].map((tk) => tk.onCancellationRequested(() => stop.cancel()));
    if (token.isCancellationRequested) stop.cancel();
    const say = (s: string) => testRun.appendOutput(s.replace(/\r?\n/g, '\r\n'));
    try {
      for (const [project, items] of byProject) {
        if (stop.token.isCancellationRequested) break;
        const wanted: vscode.TestItem[] = [];
        items.forEach((i) => this.methods(i, excluded, wanted));
        wanted.forEach((w) => testRun.enqueued(w));
        const m = await this.ws.project(project);
        const missing = await this.missingRuntime(m);
        if (missing) {
          wanted.forEach((w) => testRun.errored(w, new vscode.TestMessage(missing)));
          say(missing + '\n');
          continue;
        }
        wanted.forEach((w) => testRun.started(w));
        await this.runProject(testRun, m, items, wanted, excluded, stop.token, mode, say);
      }
    } catch (e) {
      say(`${(e as Error).message}\n`);
      void vscode.window.showErrorMessage(t('The test run failed: {0}', (e as Error).message));
    } finally {
      testRun.end();
      stops.forEach((d) => d.dispose());
      stop.dispose();
    }
  }

  private async missingRuntime(m: ProjectModel): Promise<string | undefined> {
    if (setting('testWindow.skipTargetFrameworkCompatibilityCheck', false)) return undefined;
    const majors = await installedRuntimeMajors();
    const wanted = m.targetFrameworks.map((f) => /^net(\d+)\.\d/.exec(f)?.[1]).filter(Boolean).map(Number);
    // .NET Framework and netstandard targets are left to the SDK to judge.
    if (!wanted.length || !majors.length || wanted.length < m.targetFrameworks.length) return undefined;
    if (wanted.some((w) => majors.includes(w))) return undefined;
    return t('{0} targets {1}, but that .NET runtime is not installed. Install it, or turn on "dotnet.testWindow.skipTargetFrameworkCompatibilityCheck".', m.name, m.targetFrameworks.join(', '));
  }

  private async onlyInstalledFramework(m: ProjectModel): Promise<string | undefined> {
    if (m.targetFrameworks.length < 2 || setting('testWindow.skipTargetFrameworkCompatibilityCheck', false)) return undefined;
    const majors = await installedRuntimeMajors();
    const major = (f: string) => Number(/^net(\d+)\.\d/.exec(f)?.[1] ?? NaN);
    const runnable = m.targetFrameworks.filter((f) => majors.includes(major(f))).sort((a, b) => major(b) - major(a));
    return runnable.length && runnable.length < m.targetFrameworks.length ? runnable[0] : undefined;
  }

  private async runProject(testRun: vscode.TestRun, m: ProjectModel, items: vscode.TestItem[], wanted: vscode.TestItem[], excluded: Set<vscode.TestItem>,
    token: vscode.CancellationToken, mode: string, say: (s: string) => void) {
    await vscode.workspace.saveAll(false);
    const results = fs.mkdtempSync(path.join(os.tmpdir(), 'sharpbench-'));
    const args = ['test', m.file, '-c', this.ws.configuration, '--logger', 'trx', '--results-directory', results];
    const whole = !excluded.size && items.some((i) => this.data.get(i)!.kind === 'project');
    if (!whole) {
      const classes: string[] = [], methods: string[] = [], loose: string[] = [];
      const name = (d: Data) => {
        if (d.loose) loose.push(d.kind === 'class' ? d.fqn : d.fqn.slice(0, d.fqn.lastIndexOf('.')));
        else (d.kind === 'class' ? classes : methods).push(d.fqn);
      };
      for (const i of items) {
        const d = this.data.get(i)!;
        if (excluded.size || d.kind === 'namespace' || d.kind === 'project') {
          const all: vscode.TestItem[] = [];
          this.methods(i, excluded, all);
          all.forEach((a) => name(this.data.get(a)!));
        } else name(d);
      }
      // A very long filter does not fit on a command line; run everything and report what was asked.
      if (loose.length) say(t('Tests of a fixture with arguments can only be selected by the start of the class name, so the whole fixture runs, and any class whose name starts the same way.') + '\n');
      const filter = testFilter(classes, methods, loose);
      if (filter.length < 8000) args.push('--filter', filter);
    }
    if (setting('testWindow.disableBuildOnRun', false)) args.push('--no-build');
    else if (setting('build.skipAnalyzersForImplicitBuilds', true)) args.push('-p:RunAnalyzers=false');
    const settings = vscode.workspace.getConfiguration('dotnet').get<string>('unitTests.runSettingsPath');
    if (settings) args.push('--settings', path.resolve(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? m.dir, settings));
    if (mode === 'coverage') args.push('--collect', 'XPlat Code Coverage');
    // A project that also targets runtimes this machine lacks would fail as a whole; run the newest one it has.
    const framework = await this.onlyInstalledFramework(m);
    if (framework) {
      args.push('-f', framework);
      say(t('Some target runtimes of {0} are not installed; running the tests on {1}.', m.name, framework) + '\n');
    }

    let output = '';
    const code = await this.spawnTest(args, m.dir, token, mode === 'debug', (s) => { output += s; say(s); });
    if (token.isCancellationRequested) return void wanted.forEach((w) => testRun.skipped(w));

    const files = walk(results);
    const parsed = files.filter((f) => f.endsWith('.trx')).flatMap((f) => parseTrx(fs.readFileSync(f, 'utf8')));
    // A crashed test process leaves part of the results; the rest must not look skipped.
    const aborted = /Test Run Aborted|test run was aborted|Test host process crashed/i.test(output);
    const unrun = aborted ? t('The test process crashed before this test finished. See the test output.')
      : /No test matches/.test(output) ? t('No test matched this name. Run its class or project.') : undefined;
    const added = this.unlisted(testRun, m.file, parsed);
    // Whatever ran is reported, asked for or not, so no row keeps an outdated mark.
    const ran = new Set(parsed.map((r) => r.fqn));
    const root = this.controller.items.get(m.file);
    const listed: vscode.TestItem[] = [];
    if (root) this.methods(root, excluded, listed);
    const also = listed.filter((i) => !wanted.includes(i) && ran.has(this.data.get(i)!.fqn));
    this.report(testRun, [...new Set([...wanted, ...also, ...added])], parsed, code, unrun);
    // Results with a failure in them are a finished run too; a broken build or host leaves none.
    await this.remember(m.file, added, parsed, whole && !aborted && parsed.length > 0 && (code === 0 || parsed.some((r) => r.outcome === 'failed')));
    if (mode === 'coverage') this.addCoverage(testRun, files.filter((f) => f.endsWith('cobertura.xml')), m, say);
    else fs.rmSync(results, { recursive: true, force: true });
  }

  private spawnTest(args: string[], cwd: string, token: vscode.CancellationToken, debug: boolean, say: (s: string) => void): Promise<number> {
    trace(`> ${dotnetPath(true)} ${args.join(' ')}`);
    return new Promise((resolve, reject) => {
      const child = spawn(dotnetPath(true), args, {
        cwd, detached: process.platform !== 'win32',
        env: { ...process.env, ...dotnetEnv(debug ? { VSTEST_HOST_DEBUG: '1' } : {}) },
      });
      track(child);
      let attached = false, buffer = '';
      let session: vscode.DebugSession | undefined;
      const started = vscode.debug.onDidStartDebugSession((s) => { if (s.name === 'C# test') session = s; });
      const stopped = vscode.debug.onDidTerminateDebugSession((s) => { if (s.name === 'C# test' && child.exitCode === null) killTree(child); });
      const cancel = token.onCancellationRequested(() => { killTree(child); if (session) void vscode.debug.stopDebugging(session); });
      const onData = (d: Buffer) => {
        const s = String(d);
        say(s);
        if (!debug || attached) return;
        buffer += s;
        const pid = /Process Id:\s*(\d+)/.exec(buffer);
        if (pid) {
          attached = true;
          const config = { type: 'coreclr', request: 'attach', name: 'C# test', processId: Number(pid[1]), justMyCode: vscode.workspace.getConfiguration('csharp').get('debug.justMyCode', true) };
          vscode.debug.startDebugging(vscode.workspace.getWorkspaceFolder(vscode.Uri.file(cwd)), config, { testRun: undefined })
            .then((ok) => { if (!ok) killTree(child); }, () => killTree(child));
        }
      };
      child.stdout.on('data', onData);
      child.stderr.on('data', onData);
      child.on('error', reject);
      child.on('close', (code) => {
        started.dispose(); stopped.dispose(); cancel.dispose();
        resolve(code ?? 1);
      });
    });
  }

  private report(testRun: vscode.TestRun, wanted: vscode.TestItem[], results: TrxResult[], code: number, unrun?: string) {
    const byFqn = new Map<string, TrxResult[]>();
    for (const r of results) byFqn.set(r.fqn, [...(byFqn.get(r.fqn) ?? []), r]);
    for (const item of wanted) {
      const d = this.data.get(item)!;
      const found = byFqn.get(d.fqn);
      if (!found) {
        if (unrun) { testRun.errored(item, new vscode.TestMessage(unrun)); continue; }
        // A failed run with no failed test means something broke: never let that look like a skip.
        if (code !== 0 && !results.some((r) => r.outcome === 'failed')) testRun.errored(item, new vscode.TestMessage(t('The tests did not run: the build or the test host failed. See the test output.')));
        else testRun.skipped(item);
        continue;
      }
      const duration = found.reduce((s, r) => s + r.duration, 0);
      for (const r of found) if (r.output) testRun.appendOutput(r.output.replace(/\r?\n/g, '\r\n') + '\r\n', undefined, item);
      const failed = found.filter((r) => r.outcome === 'failed');
      if (failed.length) {
        testRun.failed(item, failed.map((r) => {
          const message = new vscode.TestMessage(`${found.length > 1 ? r.name + '\n' : ''}${r.message}\n${r.stack}`);
          const at = failureLocation(r.stack);
          if (at && fs.existsSync(at.file)) message.location = new vscode.Location(vscode.Uri.file(at.file), new vscode.Position(at.line - 1, 0));
          else if (item.uri && item.range) message.location = new vscode.Location(item.uri, item.range);
          return message;
        }), duration);
      } else if (found.every((r) => r.outcome === 'skipped')) testRun.skipped(item);
      else testRun.passed(item, duration);
    }
  }

  private addCoverage(testRun: vscode.TestRun, reports: string[], m: ProjectModel, say: (s: string) => void) {
    if (!reports.length) {
      const msg = t('{0} produced no coverage. Add the package "coverlet.collector" to the test project.', m.name);
      say(msg + '\n');
      void vscode.window.showWarningMessage(msg);
      return;
    }
    this.lastReport = reports[0];
    for (const report of reports) {
      for (const f of parseCobertura(fs.readFileSync(report, 'utf8'))) {
        if (!fs.existsSync(f.file)) continue;
        const coverage = new vscode.FileCoverage(vscode.Uri.file(f.file), new vscode.TestCoverageCount([...f.lines.values()].filter(Boolean).length, f.lines.size));
        this.coverage.set(coverage, f.lines);
        testRun.addCoverage(coverage);
      }
    }
  }
}

function fromFqn(fqn: string): SourceTest {
  const parts = fqn.split('.');
  const method = parts.pop()!, cls = parts.pop() ?? '';
  return { namespace: parts.join('.'), classes: cls.split('+'), method, line: 0, theory: false };
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
