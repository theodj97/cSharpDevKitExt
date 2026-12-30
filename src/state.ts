import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseSolution, Solution } from './solution';
import { loadProject, invalidate, ProjectModel } from './project';
import { trace } from './dotnet';

const EXCLUDE = '{**/node_modules/**,**/bin/**,**/obj/**,**/.git/**,**/.editor-test/**}';

export class Workspace {
  /** The open solution. In workspace mode `file` is '' and projects are every project found. */
  solution: Solution | undefined;
  solutionFiles: string[] = [];
  private changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;
  readonly problems = vscode.languages.createDiagnosticCollection('sharpbench');
  private loading: Promise<void> | undefined;

  constructor(readonly context: vscode.ExtensionContext) {}

  get configuration(): string { return this.context.workspaceState.get('configuration', 'Debug'); }
  async setConfiguration(v: string) { await this.context.workspaceState.update('configuration', v); this.refresh(); }
  get startupProject(): string | undefined { return this.context.workspaceState.get('startupProject'); }
  async setStartupProject(v: string) { await this.context.workspaceState.update('startupProject', v); this.changed.fire(); }
  profileFor(project: string): string | undefined { return this.context.workspaceState.get(`profile:${project}`); }
  setProfile(project: string, v: string) { return this.context.workspaceState.update(`profile:${project}`, v); }
  frameworkFor(project: string): string { return this.context.workspaceState.get(`tfm:${project}`, ''); }
  setFramework(project: string, v: string) { return this.context.workspaceState.update(`tfm:${project}`, v); }

  async findSolutions(): Promise<string[]> {
    const uris = await vscode.workspace.findFiles('**/*.{sln,slnx,slnf}', EXCLUDE, 200);
    this.solutionFiles = uris.map((u) => u.fsPath).sort((a, b) => a.split(path.sep).length - b.split(path.sep).length || a.localeCompare(b));
    await vscode.commands.executeCommand('setContext', 'sharpbench.hasSolutionFiles', this.solutionFiles.length > 0);
    return this.solutionFiles;
  }

  /** Picks the remembered, configured or only solution; otherwise every project in the folder. */
  initialize(): Promise<void> {
    return (this.loading ??= (async () => {
      const files = await this.findSolutions();
      const remembered = this.context.workspaceState.get<string>('solution');
      const folder = vscode.workspace.workspaceFolders?.[0];
      const setting = vscode.workspace.getConfiguration('dotnet').get<string>('defaultSolution');
      const configured = setting && setting !== 'disable' && folder ? path.resolve(folder.uri.fsPath, setting) : undefined;
      // '' is the user's choice of "no solution"; undefined means nothing was chosen yet.
      if (remembered === '') return void (await this.load(undefined));
      let pick = [remembered, configured].find((f) => f && fs.existsSync(f));
      if (!pick && files.length) {
        // Several solutions: open the most likely one right away and offer the others.
        const depth = files[0].split(path.sep).length;
        const top = files.filter((f) => f.split(path.sep).length === depth && !f.endsWith('.slnf'));
        const named = folder ? path.basename(folder.uri.fsPath).toLowerCase() : '';
        const score = (f: string) => (path.parse(f).name.toLowerCase() === named ? 2 : 0) + (f.endsWith('.slnx') ? 1 : 0);
        pick = [...(top.length ? top : files)].sort((x, y) => score(y) - score(x))[0];
        if (files.length > 1) {
          void vscode.window.showInformationMessage(vscode.l10n.t('Opened {0}. This folder has {1} solution files.', path.basename(pick), files.length), vscode.l10n.t('Switch Solution'))
            .then((a) => a && vscode.commands.executeCommand('sharpbench.openSolution'));
        }
      }
      await this.load(pick);
    })());
  }

  async open(file: string) {
    await this.context.workspaceState.update('solution', file);
    await this.load(file);
    // Tell the C# language server to load the same solution.
    const folder = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(file));
    if (folder && !file.endsWith('.slnf')) {
      const c = vscode.workspace.getConfiguration('dotnet', folder.uri);
      const rel = path.relative(folder.uri.fsPath, file);
      if (c.get('defaultSolution') !== rel) {
        await c.update('defaultSolution', rel, vscode.ConfigurationTarget.Workspace).then(undefined, (e) => trace(String(e)));
        // The server is still reading the changed setting; restarting on top of that shows an error.
        await new Promise((r) => setTimeout(r, 3000));
        await vscode.commands.executeCommand('dotnet.restartServer').then(undefined, () => undefined);
      }
    }
  }

  async openWorkspaceMode() {
    await this.context.workspaceState.update('solution', '');
    await this.load(undefined);
  }

  private async load(file: string | undefined) {
    invalidate();
    this.problems.clear();
    try {
      if (file) this.solution = parseSolution(file);
      else {
        const found = await vscode.workspace.findFiles('**/*.{csproj,fsproj,vbproj}', EXCLUDE, 500);
        this.solution = found.length
          ? { file: '', folders: [], files: [], projects: found.map((u) => ({ path: u.fsPath, folder: '' })).sort((a, b) => a.path.localeCompare(b.path)), configurations: ['Debug', 'Release'] }
          : undefined;
      }
    } catch (e) {
      this.solution = undefined;
      void vscode.window.showErrorMessage(vscode.l10n.t('Could not read {0}: {1}', path.basename(file ?? ''), (e as Error).message));
    }
    const c = (k: string, v: unknown) => vscode.commands.executeCommand('setContext', `sharpbench.${k}`, v);
    await c('solutionOpened', !!this.solution);
    await c('editableSolution', /\.slnx?$/i.test(this.solution?.file ?? ''));
    await c('hasMultipleSolutions', this.solutionFiles.length > 1);
    await c('generatedSolution', this.solution?.file === '');
    await c('dotnetDetected', !!this.solution || this.solutionFiles.length > 0);
    await this.publishContexts();
    this.changed.fire();
  }

  private async publishContexts() {
    const projects = this.solution?.projects.map((p) => p.path) ?? [];
    await vscode.commands.executeCommand('setContext', 'sharpbench.loadedProjects', projects);
    await vscode.commands.executeCommand('setContext', 'sharpbench.foldersWithProjects', [...new Set(projects.map((p) => path.dirname(p)))]);
  }

  /** Re-reads the solution file and re-evaluates projects. */
  async reload() {
    await this.findSolutions();
    const file = this.solution?.file;
    await this.load(file && fs.existsSync(file) ? file : undefined);
  }

  refresh() { invalidate(); this.changed.fire(); }

  async project(file: string): Promise<ProjectModel> {
    const m = await loadProject(file, this.configuration, this.frameworkFor(file));
    const uri = vscode.Uri.file(file);
    if (m.error && vscode.workspace.getConfiguration('dotnet').get('enablePublishIssuesToProblems', true)) {
      const d = new vscode.Diagnostic(new vscode.Range(0, 0, 0, 1), m.error, vscode.DiagnosticSeverity.Error);
      d.source = 'Sharp Bench';
      this.problems.set(uri, [d]);
    } else this.problems.delete(uri);
    return m;
  }

  projects(): Promise<ProjectModel[]> {
    return Promise.all((this.solution?.projects ?? []).map((p) => this.project(p.path)));
  }

  /** The project whose folder most closely contains the file. */
  projectOf(file: string): string | undefined {
    const list = (this.solution?.projects ?? []).map((p) => p.path);
    if (list.includes(file)) return file;
    return list.filter((p) => !path.relative(path.dirname(p), file).startsWith('..'))
      .sort((a, b) => path.dirname(b).length - path.dirname(a).length)[0];
  }
}
