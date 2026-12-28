import * as vscode from 'vscode';
import * as path from 'node:path';
import { Workspace } from '../state';
import { SolutionTree, Node } from '../tree';
import { dotnet, run } from '../dotnet';
import * as edits from '../edits';
import { fail, pickProject, progress, t } from '../ui';
import { parsePackageSearch, parseVulnerable, compareVersions } from '../nugetParse';

const prerelease = () => vscode.workspace.getConfiguration('nuget').get('includePrereleasePackageVersions', false);

export async function searchPackages(query: string, cwd: string, token?: vscode.CancellationToken, take = 40) {
  const args = ['package', 'search', query, '--format', 'json', '--take', String(take), ...(prerelease() ? ['--prerelease'] : [])];
  return parsePackageSearch(await dotnet(args, { cwd, token, timeoutMs: 60000 }));
}

export async function packageVersions(id: string, cwd: string, token?: vscode.CancellationToken): Promise<string[]> {
  const args = ['package', 'search', id, '--exact-match', '--format', 'json', ...(prerelease() ? ['--prerelease'] : [])];
  const out = parsePackageSearch(await dotnet(args, { cwd, token, timeoutMs: 60000 }));
  return [...new Set(out.map((p) => p.version))].sort(compareVersions).reverse();
}

function pickPackage(cwd: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const q = vscode.window.createQuickPick();
    q.placeholder = t('Type to search NuGet packages');
    q.matchOnDescription = true;
    let timer: NodeJS.Timeout | undefined;
    let source: vscode.CancellationTokenSource | undefined;
    const search = (text: string) => {
      clearTimeout(timer);
      source?.cancel();
      timer = setTimeout(async () => {
        const mine = (source = new vscode.CancellationTokenSource());
        q.busy = true;
        try {
          const found = await searchPackages(text, cwd, mine.token);
          if (mine.token.isCancellationRequested) return;
          const best = new Map(found.map((p) => [p.id, p]));
          q.items = [...best.values()].map((p) => ({ label: p.id, description: p.version, detail: p.downloads ? t('{0} downloads', p.downloads.toLocaleString('en-US')) : p.source, alwaysShow: true }));
          q.title = q.items.length ? undefined : t('No package matches "{0}"', text);
        } catch (e) {
          if (!mine.token.isCancellationRequested) q.title = t('Search failed. Check your connection and NuGet sources: {0}', (e as Error).message.split('\n')[0]);
        } finally { if (source === mine) q.busy = false; }
      }, 300);
    };
    q.onDidChangeValue(search);
    q.onDidAccept(() => { resolve(q.selectedItems[0]?.label); q.hide(); });
    q.onDidHide(() => { clearTimeout(timer); source?.cancel(); resolve(undefined); q.dispose(); });
    q.show();
    search('');
  });
}

export function registerNuGetCommands(ws: Workspace, tree: SolutionTree) {
  const sub = ws.context.subscriptions;
  const cmd = (id: string, f: (...a: any[]) => unknown) =>
    sub.push(vscode.commands.registerCommand(`sharpbench.${id}`, async (...a) => { try { return await f(...a); } catch (e) { fail(t('NuGet'), e); } }));

  async function install(project: string, id: string, version: string) {
    await progress(t('Installing {0} {1}', id, version), (token) =>
      dotnet(edits.addPackage(project, id, version), { cwd: path.dirname(project), token }));
    tree.vulnerable.delete(project);
    ws.refresh();
    void checkVulnerable(project);
  }

  async function pickVersion(id: string, cwd: string, current?: string): Promise<string | undefined> {
    const versions = await progress(t('Reading versions of {0}', id), (token) => packageVersions(id, cwd, token));
    if (!versions.length) throw new Error(t('No version of {0} was found in your NuGet sources.', id));
    return (await vscode.window.showQuickPick(
      versions.map((v, i) => ({ label: v, description: v === current ? t('installed') : i === 0 ? t('latest') : '' })),
      { placeHolder: t('Select a version of {0}', id) }))?.label;
  }

  cmd('addNuGetPackage', async (arg) => {
    const project = await pickProject(ws, arg, t('Add the package to which project?'));
    if (!project) return;
    const cwd = path.dirname(project);
    const id = await pickPackage(cwd);
    if (!id) return;
    const version = await pickVersion(id, cwd, (await ws.project(project)).packages.find((p) => p.name === id)?.version);
    if (version) await install(project, id, version);
  });

  async function installed(arg: unknown, placeHolder: string) {
    const project = await pickProject(ws, arg, t('Which project?'), async (p) => (await ws.project(p)).packages.length > 0);
    if (!project) return undefined;
    const m = await ws.project(project);
    let id = arg instanceof Node && arg.kind === 'PackageDependency' ? arg.value : undefined;
    if (!id) {
      if (!m.packages.length) { void vscode.window.showInformationMessage(t('{0} has no packages.', m.name)); return undefined; }
      id = (await vscode.window.showQuickPick(m.packages.map((p) => ({ label: p.name, description: p.version })), { placeHolder }))?.label;
    }
    return id ? { project, id, current: m.packages.find((p) => p.name === id)?.version } : undefined;
  }

  cmd('updateNuGetPackage', async (arg) => {
    const p = await installed(arg, t('Package to update'));
    if (!p) return;
    const version = await pickVersion(p.id, path.dirname(p.project), p.current);
    if (version && version !== p.current) await install(p.project, p.id, version);
  });

  cmd('removeNuGetPackage', async (arg) => {
    const p = await installed(arg, t('Package to remove'));
    if (!p) return;
    await progress(t('Removing {0}', p.id), (token) => dotnet(edits.removePackage(p.project, p.id), { cwd: path.dirname(p.project), token }));
    tree.vulnerable.delete(p.project);
    ws.refresh();
  });

  async function checkVulnerable(project: string) {
    const r = await run(['list', project, 'package', '--vulnerable', '--format', 'json'], { cwd: path.dirname(project), quiet: true, timeoutMs: 120000 });
    if (r.code !== 0) return;
    const bad = parseVulnerable(r.stdout);
    if (bad.size) { tree.vulnerable.set(project, bad); tree.refresh(); }
  }
  /** Marks vulnerable packages of every project; runs in the background after a solution opens. */
  async function checkAll() {
    tree.vulnerable.clear();
    for (const p of ws.solution?.projects ?? []) await checkVulnerable(p.path);
  }
  cmd('checkVulnerablePackages', checkAll);
  return { checkAll };
}
