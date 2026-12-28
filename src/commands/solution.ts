import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Workspace } from '../state';
import { SolutionTree, Node } from '../tree';
import { dotnet } from '../dotnet';
import { fail, fsPathOf, needSolution, pickProject, progress, t } from '../ui';
import * as edits from '../edits';
import { insertItem, parseTemplates, validName, Template } from '../text';

export function registerSolutionCommands(ws: Workspace, tree: SolutionTree, view: vscode.TreeView<Node>) {
  const cmd = (id: string, f: (...a: any[]) => unknown) => ws.context.subscriptions.push(
    vscode.commands.registerCommand(`sharpbench.${id}`, async (...a) => { try { await f(...a); } catch (e) { fail(t('Sharp Bench'), e); } }));
  const checkName = (v: string) => { const e = validName(v); return e && t(e); };
  const root = () => vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

  async function openSolution(arg?: unknown) {
    let file = fsPathOf(arg);
    if (!file || !/\.(sln|slnx|slnf)$/i.test(file)) {
      const found = await ws.findSolutions();
      const items = [
        ...found.map((f) => ({ label: path.basename(f), description: vscode.workspace.asRelativePath(f), file: f })),
        { label: t('$(folder) Open without a solution (every project in the folder)'), description: '', file: '' },
        { label: t('$(folder-opened) Browse…'), description: '', file: '?' },
      ];
      const pick = await vscode.window.showQuickPick(items, { placeHolder: t('Select a solution') });
      if (!pick) return;
      if (pick.file === '') return ws.openWorkspaceMode();
      file = pick.file;
      if (file === '?') {
        const chosen = await vscode.window.showOpenDialog({ filters: { [t('Solution')]: ['sln', 'slnx', 'slnf'] }, canSelectMany: false });
        if (!chosen) return;
        file = chosen[0].fsPath;
      }
    }
    await ws.open(file);
  }
  cmd('openSolution', openSolution);
  cmd('openWorkspaceMode', () => ws.openWorkspaceMode());

  /** Runs a `dotnet` edit under a progress bar, then re-reads the solution. */
  async function edit(title: string, args: string[], cwd?: string) {
    await progress(title, (token) => dotnet(args, { cwd: cwd ?? root(), token }));
    await ws.reload();
  }

  async function solutionFile(arg?: unknown): Promise<string | undefined> {
    const given = fsPathOf(arg);
    if (given && /\.slnx?$/i.test(given)) return given;
    if (!(await needSolution(ws))) return undefined;
    const file = ws.solution!.file;
    if (!file) {
      const create = t('Create a Solution File');
      if (await vscode.window.showWarningMessage(t('There is no solution file yet.'), create) === create) return createSolutionFile();
      return undefined;
    }
    if (file.endsWith('.slnf')) { void vscode.window.showWarningMessage(t('A solution filter (.slnf) is read only here. Open its solution to change it.')); return undefined; }
    return file;
  }

  async function createSolutionFile(): Promise<string | undefined> {
    const dir = root();
    if (!dir) return undefined;
    await ws.initialize();
    const name = await vscode.window.showInputBox({ prompt: t('Solution name'), value: path.basename(dir), validateInput: checkName });
    if (!name) return undefined;
    const projects = ws.solution?.file === '' ? ws.solution.projects.map((p) => p.path) : [];
    await progress(t('Creating the solution'), async (token) => {
      await dotnet(['new', 'sln', '-n', name], { cwd: dir, token });
      const made = [`${name}.slnx`, `${name}.sln`].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f))!;
      if (projects.length) await dotnet(['sln', made, 'add', ...projects], { cwd: dir, token });
    });
    const file = [`${name}.slnx`, `${name}.sln`].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f))!;
    await ws.findSolutions();
    await ws.open(file);
    return file;
  }
  cmd('saveSolutionFile', createSolutionFile);

  async function templates(type: 'project' | 'item', cwd?: string): Promise<Template[]> {
    const out = await dotnet(['new', 'list', '--type', type, '--language', 'C#'], { cwd: cwd ?? root() });
    return parseTemplates(out);
  }

  async function newProject(arg?: unknown) {
    await ws.initialize();
    // Better to say it before creating anything than to leave a project out of the solution.
    if (ws.solution?.file.endsWith('.slnf')) return void vscode.window.showWarningMessage(t('A solution filter (.slnf) is read only here. Open its solution to change it.'));
    const list = await progress(t('Reading project templates'), () => templates('project'));
    const pick = await vscode.window.showQuickPick(
      list.map((x) => ({ label: x.name, description: x.shortName, detail: x.tags, template: x })),
      { placeHolder: t('Select a project template'), matchOnDescription: true, matchOnDetail: true });
    if (!pick) return;
    const name = await vscode.window.showInputBox({ prompt: t('Project name'), validateInput: checkName });
    if (!name) return;
    let parent = fsPathOf(arg);
    if (!parent || !fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) {
      const chosen = await vscode.window.showOpenDialog({
        canSelectFiles: false, canSelectFolders: true, canSelectMany: false, openLabel: t('Create here'),
        defaultUri: root() ? vscode.Uri.file(root()!) : undefined,
      });
      if (!chosen) return;
      parent = chosen[0].fsPath;
    }
    const dir = path.join(parent, name);
    if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw new Error(t('The folder {0} already exists and is not empty.', dir));
    await ws.initialize();
    const sln = ws.solution?.file.match(/\.slnx?$/i) ? ws.solution.file : undefined;
    await progress(t('Creating {0}', name), async (token) => {
      await dotnet(['new', pick.template.shortName, '-n', name, '-o', dir], { cwd: parent, token });
      const projects = fs.readdirSync(dir).filter((f) => /\.\w+proj$/i.test(f));
      if (sln && projects.length) await dotnet(['sln', sln, 'add', path.join(dir, projects[0])], { cwd: path.dirname(sln), token });
    });
    if (!root()) await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(dir));
    else await ws.reload();
  }
  cmd('addNewProject', newProject);
  cmd('addNewProjectFromNewFileMenu', () => newProject());
  cmd('addNewProjectToFolder', newProject);

  async function newFile(arg?: unknown) {
    let folder = fsPathOf(arg);
    if (folder && fs.existsSync(folder) && !fs.statSync(folder).isDirectory()) folder = path.dirname(folder);
    if (!folder) {
      const active = vscode.window.activeTextEditor?.document.uri;
      if (active?.scheme === 'file' && ws.projectOf(active.fsPath)) folder = path.dirname(active.fsPath);
    }
    if (!folder) {
      const project = await pickProject(ws, undefined, t('Add the file to which project?'));
      if (!project) return;
      folder = path.dirname(project);
    }
    const list = await progress(t('Reading item templates'), () => templates('item', folder));
    const common = ['class', 'interface', 'record', 'enum', 'struct', 'razorcomponent', 'apicontroller'];
    const rank = (x: Template) => { const i = common.indexOf(x.shortName); return i < 0 ? common.length : i; };
    const pick = await vscode.window.showQuickPick(
      list.sort((a, b) => rank(a) - rank(b)).map((x) => ({ label: x.name, description: x.shortName, template: x })),
      { placeHolder: t('Select a file template'), matchOnDescription: true });
    if (!pick) return;
    const name = await vscode.window.showInputBox({ prompt: t('Name (without extension)'), validateInput: checkName });
    if (!name) return;
    const before = new Set(fs.readdirSync(folder));
    const stem = name.replace(/\.(cs|razor|cshtml)$/i, '');
    await edit(t('Creating {0}', stem), ['new', pick.template.shortName, '-n', stem, '-o', folder], folder);
    const made = fs.readdirSync(folder).find((f) => !before.has(f) && fs.statSync(path.join(folder!, f)).isFile());
    if (made) await vscode.window.showTextDocument(vscode.Uri.file(path.join(folder, made)));
  }
  cmd('addNewFile', newFile);
  cmd('addNewFileFromNewFileMenu', () => newFile());
  cmd('addNewFileToFolder', newFile);

  cmd('addExistingProject', async (arg) => {
    const sln = await solutionFile(arg);
    if (!sln) return;
    const chosen = await vscode.window.showOpenDialog({
      filters: { [t('Projects')]: ['csproj', 'fsproj', 'vbproj'] }, canSelectMany: true,
      defaultUri: vscode.Uri.file(path.dirname(sln)), openLabel: t('Add to solution'),
    });
    if (chosen) await edit(t('Adding to the solution'), edits.addToSolution(sln, chosen.map((u) => u.fsPath)), path.dirname(sln));
  });
  cmd('addProjectToSolutionFromExplorer', async (uri: vscode.Uri) => {
    const sln = await solutionFile();
    if (sln && uri) await edit(t('Adding to the solution'), edits.addToSolution(sln, [uri.fsPath]), path.dirname(sln));
  });

  cmd('removeProject', async (arg) => {
    const sln = await solutionFile();
    if (!sln) return;
    const project = await pickProject(ws, arg, t('Remove which project from the solution?'));
    if (!project || !edits.canRemoveProject(ws.solution!.projects, project)) return;
    const yes = t('Remove');
    if (await vscode.window.showWarningMessage(t('Remove {0} from the solution? Its files stay on disk.', path.basename(project)), { modal: true }, yes) !== yes) return;
    await edit(t('Removing from the solution'), edits.removeFromSolution(sln, project), path.dirname(sln));
  });

  cmd('addLinkedFile', async (arg) => {
    const project = await pickProject(ws, arg, t('Link the file into which project?'));
    if (!project) return;
    const chosen = await vscode.window.showOpenDialog({ canSelectMany: false, openLabel: t('Add link'), defaultUri: vscode.Uri.file(path.dirname(project)) });
    if (!chosen) return;
    const file = chosen[0].fsPath;
    const dir = path.dirname(project);
    if (!path.relative(dir, file).startsWith('..')) return void vscode.window.showWarningMessage(t('That file is already inside the project folder.'));
    const itemType = /\.cs$/i.test(file) ? 'Compile' : 'None';
    const doc = await vscode.workspace.openTextDocument(project);
    const next = insertItem(doc.getText(), itemType, path.relative(dir, file).replace(/\//g, '\\'), path.basename(file));
    const e = new vscode.WorkspaceEdit();
    e.replace(doc.uri, new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length)), next);
    await vscode.workspace.applyEdit(e);
    await doc.save();
    ws.refresh();
  });

  cmd('addProjectReference', async (arg) => {
    const project = await pickProject(ws, arg, t('Add a reference to which project?'));
    if (!project) return;
    const has = new Set((await ws.project(project)).projectRefs);
    const items = ws.solution!.projects.filter((p) => p.path !== project && !has.has(p.path))
      .map((p) => ({ label: path.basename(p.path).replace(/\.\w+proj$/i, ''), description: vscode.workspace.asRelativePath(p.path), file: p.path }));
    if (!items.length) return void vscode.window.showInformationMessage(t('There is no other project left to reference.'));
    const picks = await vscode.window.showQuickPick(items, { canPickMany: true, placeHolder: t('Projects to reference') });
    if (picks?.length) await edit(t('Adding references'), edits.addReferences(project, picks.map((p) => p.file)), path.dirname(project));
  });

  cmd('removeProjectReference', async (arg) => {
    const project = await pickProject(ws, arg, t('Remove a reference from which project?'));
    if (!project) return;
    let refs = (await ws.project(project)).projectRefs;
    if (arg instanceof Node && arg.kind === 'ProjectDependency') refs = [arg.value];
    else {
      if (!refs.length) return void vscode.window.showInformationMessage(t('This project references no other project.'));
      const picks = await vscode.window.showQuickPick(
        refs.map((r) => ({ label: path.basename(r), description: vscode.workspace.asRelativePath(r), file: r })),
        { canPickMany: true, placeHolder: t('References to remove') });
      if (!picks?.length) return;
      refs = picks.map((p) => p.file);
    }
    await edit(t('Removing references'), edits.removeReferences(project, refs), path.dirname(project));
  });

  cmd('selectActiveConfiguration', async () => {
    if (!(await needSolution(ws))) return;
    const pick = await vscode.window.showQuickPick(
      ws.solution!.configurations.map((c) => ({ label: c, description: c === ws.configuration ? t('current') : '' })),
      { placeHolder: t('Configuration used to build, run and test') });
    if (pick) await ws.setConfiguration(pick.label);
  });

  cmd('revealInProjectDetails', async (arg) => {
    const file = fsPathOf(arg) ?? vscode.window.activeTextEditor?.document.uri.fsPath;
    if (!file) return;
    const node = await tree.find(file);
    if (node) await view.reveal(node, { select: true, focus: true, expand: true });
    else void vscode.window.showInformationMessage(t('{0} is not part of the open solution.', path.basename(file)));
  });
  cmd('revealInExplorer', async (arg) => {
    const file = fsPathOf(arg);
    if (file) await vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(file));
  });
  cmd('projectDetails.collapseAll', () => vscode.commands.executeCommand('workbench.actions.treeView.sharpbench.solutionExplorer.collapseAll'));
  cmd('refresh', () => ws.reload());
}
