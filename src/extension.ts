import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';
import { Workspace } from './state';
import { SolutionTree, Node } from './tree';
import { registerSolutionCommands } from './commands/solution';
import { registerBuildCommands } from './commands/build';
import { registerDebugCommands } from './commands/debug';
import { registerNuGetCommands } from './commands/nuget';
import { registerMiscCommands } from './commands/misc';
import { Tests } from './tests/controller';
import { registerMsbuildLanguage } from './msbuildLang';
import { log, run, trace, killAll } from './dotnet';
import { offerCSharpExtension } from './csharpExtension';

export async function activate(context: vscode.ExtensionContext) {
  const ws = new Workspace(context);
  const tree = new SolutionTree(ws);
  const view = vscode.window.createTreeView<Node>('sharpbench.solutionExplorer', { treeDataProvider: tree, showCollapseAll: false });
  context.subscriptions.push(view, ws.problems);

  registerSolutionCommands(ws, tree, view);
  registerBuildCommands(ws);
  registerDebugCommands(ws);
  const nuget = registerNuGetCommands(ws, tree);
  const tests = new Tests(ws);
  registerMiscCommands(ws, tests);
  registerMsbuildLanguage(context);
  watch(ws);
  trackActiveEditor(ws);

  await ws.initialize();
  void tests.refresh();
  void restoreIfNeeded(ws);
  if (ws.solution) void offerCSharpExtension();
  // The first time a folder has a solution, open the view instead of leaving it folded at the bottom.
  if (ws.solution && !context.workspaceState.get('revealed')) {
    await context.workspaceState.update('revealed', true);
    const [top] = await tree.getChildren();
    if (top) void view.reveal(top, { select: false, focus: false, expand: true }).then(undefined, (e) => trace(String(e)));
  }
  if (ws.solution) void nuget.checkAll().catch((e) => trace(String(e)));
  const sdk = await run(['--version'], { quiet: true });
  if (sdk.code !== 0 && ws.solution && !vscode.workspace.getConfiguration('dotnet').get('suppressSdkInstallView', true)) {
    void vscode.commands.executeCommand('sharpbench.checkHealth');
  } else if (sdk.code !== 0) {
    const open = vscode.l10n.t('C# Health Check');
    void vscode.window.showErrorMessage(vscode.l10n.t('The .NET SDK was not found. Install it, or set "dotnet.projectSdkPath" to the dotnet executable.'), open)
      .then((a) => a && vscode.commands.executeCommand('sharpbench.checkHealth'));
  }
  return { workspace: ws, tree, tests };
}

/** A fresh clone has no restored packages; nothing works well until it does. */
async function restoreIfNeeded(ws: Workspace) {
  if (!ws.solution) return;
  const pending = (await ws.projects()).filter((m) => m.needsRestore);
  if (!pending.length) return;
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: vscode.l10n.t('Restoring NuGet packages…') }, async () => {
    // The C# language server restores what it loads. A second restore running beside it makes it report
    // the project as broken, so wait for that one and only restore what it leaves behind.
    let left = pending;
    if (vscode.workspace.getConfiguration('dotnet').get('projects.enableAutomaticRestore', true)) {
      for (let waited = 0; left.length && waited < 90; waited += 3) {
        await new Promise((r) => setTimeout(r, 3000));
        left = left.filter((m) => !fs.existsSync(path.join(m.dir, 'obj', 'project.assets.json')));
      }
      if (!left.length) return;
    }
    for (const target of ws.solution!.file && !ws.solution!.file.endsWith('.slnf') ? [ws.solution!.file] : left.map((m) => m.file)) {
      const r = await run(['restore', target], { cwd: path.dirname(target) });
      if (r.code !== 0) {
        trace(r.stdout + r.stderr);
        void vscode.window.showErrorMessage(vscode.l10n.t('Restoring packages failed. See the output for the reason.'), vscode.l10n.t('Show Output'))
          .then((a) => a && log().show());
      }
    }
  });
  ws.refresh();
}

/** Keeps the tree in step with files on disk. */
function watch(ws: Workspace) {
  let timer: NodeJS.Timeout | undefined;
  let structural = false;
  const later = (uri: vscode.Uri, changed: boolean) => {
    const f = uri.fsPath;
    if (/[\\/](bin|obj|node_modules|\.git)([\\/]|$)/.test(f)) return;
    const project = /\.(sln|slnx|slnf|csproj|fsproj|vbproj|props|targets)$/i.test(f);
    // Editing a source file does not change the tree.
    if (changed && !project) return;
    structural ||= project;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const reload = structural;
      structural = false;
      if (reload) void ws.reload(); else ws.refresh();
    }, 700);
  };
  const w = vscode.workspace.createFileSystemWatcher('**/*');
  w.onDidCreate((u) => later(u, false));
  w.onDidDelete((u) => later(u, false));
  w.onDidChange((u) => later(u, true));
  ws.context.subscriptions.push(w, vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration('dotnet.projectSdkPath') || e.affectsConfiguration('dotnet.testWindow')) ws.refresh();
  }));
}

/** Context keys behind the buttons on editors and tabs of files outside the open solution. */
function trackActiveEditor(ws: Workspace) {
  const outsideSolution = (file: vscode.Uri | undefined) => {
    if (file?.scheme !== 'file' || !/\.(cs|csproj)$/i.test(file.fsPath) || !ws.solution?.file || ws.projectOf(file.fsPath)) return false;
    for (let dir = path.dirname(file.fsPath); dir !== path.dirname(dir); dir = path.dirname(dir)) {
      try { if (fs.readdirSync(dir).some((n) => n.endsWith('.csproj'))) return true; } catch { break; }
    }
    return false;
  };
  const update = async () => {
    const tabs = vscode.window.tabGroups.all.flatMap((g) => g.tabs.map((x) => (x.input instanceof vscode.TabInputText ? x.input.uri : undefined)));
    await vscode.commands.executeCommand('setContext', 'sharpbench.activeFileOutsideSolution', outsideSolution(vscode.window.activeTextEditor?.document.uri));
    await vscode.commands.executeCommand('setContext', 'sharpbench.outsideFiles', tabs.filter(outsideSolution).map((u) => u!.fsPath));
  };
  ws.context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(update), vscode.window.tabGroups.onDidChangeTabs(update), ws.onDidChange(update));
}

export function deactivate() { killAll(); }
