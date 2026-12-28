import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Workspace } from '../state';
import { dotnetPath, dotnetEnv, log, trace } from '../dotnet';
import { buildTarget, fail, fsPathOf, t } from '../ui';

const running = new Set<vscode.TaskExecution>();

export type Verb = 'build' | 'rebuild' | 'clean' | 'restore' | 'publish';

function setRunning() {
  return vscode.commands.executeCommand('setContext', 'sharpbench.buildInProgress', running.size > 0);
}

export function dotnetTask(name: string, args: string[], cwd: string, definition: vscode.TaskDefinition = { type: 'sharpbench' }, env: Record<string, string> = {}): vscode.Task {
  const scope = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(cwd)) ?? vscode.TaskScope.Workspace;
  const task = new vscode.Task(definition, scope, name, 'dotnet',
    new vscode.ProcessExecution(dotnetPath(), args, { cwd, env: dotnetEnv(env) }), ['$msCompile']);
  task.presentationOptions = { reveal: vscode.TaskRevealKind.Always, clear: true, panel: vscode.TaskPanelKind.Dedicated };
  return task;
}

/** Runs a task and resolves with its exit code. */
export async function execute(task: vscode.Task): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    let execution: vscode.TaskExecution | undefined;
    const ends: vscode.Disposable[] = [];
    const finish = (code: number) => {
      ends.forEach((d) => d.dispose());
      if (execution) running.delete(execution);
      void setRunning();
      resolve(code);
    };
    ends.push(vscode.tasks.onDidEndTaskProcess((e) => { if (e.execution.task.name === task.name) finish(e.exitCode ?? 1); }));
    // A terminated task may end without a process event.
    ends.push(vscode.tasks.onDidEndTask((e) => { if (e.execution.task.name === task.name) setTimeout(() => finish(130), 500); }));
    vscode.tasks.executeTask(task).then((x) => { execution = x; running.add(x); void setRunning(); }, reject);
  });
}

function binlog(verb: string, failedBefore: boolean): string[] {
  const mode = vscode.workspace.getConfiguration('dotnet').get<string>('projectsystem.msbuildBinlogs', 'off');
  if (mode === 'always' || (mode === 'failures' && failedBefore)) return [`-bl:${verb}-${Date.now()}.binlog`];
  return [];
}

export function buildArgs(verb: Verb, target: string, configuration: string, implicit = false): string[] {
  const c = vscode.workspace.getConfiguration('dotnet');
  const common = ['-p:GenerateFullPaths=true', '-consoleloggerparameters:NoSummary'];
  if (verb === 'restore') return ['restore', target, ...common];
  const args = [verb === 'rebuild' ? 'build' : verb, target, '-c', configuration, ...common];
  if (verb === 'rebuild') args.push('--no-incremental');
  if (implicit && c.get('build.skipAnalyzersForImplicitBuilds', true)) args.push('-p:RunAnalyzers=false');
  if (c.get('build.useMultithreadedMSBuild', false) && verb !== 'clean') args.push('-mt');
  return args;
}

let started = 0;
export async function build(ws: Workspace, verb: Verb, target: string, extra: string[] = [], implicit = false): Promise<boolean> {
  await vscode.workspace.saveAll(false);
  const isDir = fs.statSync(target).isDirectory();
  const cwd = isDir ? target : path.dirname(target);
  const title = `${verb} ${path.basename(target)}${started ? ` (${started})` : ''}`;
  started++;
  try {
    let code = await execute(dotnetTask(title, [...buildArgs(verb, target, ws.configuration, implicit), ...extra, ...binlog(verb, false)], cwd));
    if (code !== 0 && code !== 130 && binlog(verb, true).length && vscode.workspace.getConfiguration('dotnet').get('projectsystem.msbuildBinlogs') === 'failures') {
      code = await execute(dotnetTask(title, [...buildArgs(verb, target, ws.configuration, implicit), ...extra, ...binlog(verb, true)], cwd));
    }
    trace(`${verb} ${target} exited with ${code}`);
    if (verb === 'restore' || verb === 'build' || verb === 'rebuild') ws.refresh();
    return code === 0;
  } finally { started--; }
}

export function registerBuildCommands(ws: Workspace) {
  const sub = ws.context.subscriptions;
  const cmd = (id: string, f: (...a: any[]) => unknown) =>
    sub.push(vscode.commands.registerCommand(`sharpbench.${id}`, async (...a) => { try { return await f(...a); } catch (e) { fail(t('Build'), e); return false; } }));

  const on = (verb: Verb) => async (arg?: unknown) => {
    const target = await buildTarget(ws, arg);
    return target ? build(ws, verb, target) : false;
  };
  for (const verb of ['build', 'rebuild', 'clean', 'restore'] as const) {
    cmd(`${verb}Solution`, on(verb));
    cmd(`${verb}Folder`, on(verb));
  }

  const publish = async (arg?: unknown) => {
    let target = await buildTarget(ws, arg);
    if (!target) return false;
    // "dotnet publish -o" on several projects mixes them all in one folder, so publish one application.
    if (!/\.\w+proj$/i.test(target)) target = await publishable(ws, target);
    if (!target) return false;
    const base = fs.statSync(target).isDirectory() ? target : path.dirname(target);
    const chosen = await vscode.window.showOpenDialog({
      canSelectFiles: false, canSelectFolders: true, canSelectMany: false,
      openLabel: t('Publish here'), title: t('Publish folder'), defaultUri: vscode.Uri.file(base),
    });
    if (!chosen) return false;
    const ok = await build(ws, 'publish', target, ['-o', chosen[0].fsPath]);
    if (ok) {
      const show = t('Open Folder');
      void vscode.window.showInformationMessage(t('Published to {0}', chosen[0].fsPath), show)
        .then((a) => a === show && vscode.commands.executeCommand('revealFileInOS', chosen[0]));
    }
    return ok;
  };
  cmd('publish', publish);
  cmd('publishFolder', publish);

  cmd('cancelBuild', () => { for (const e of running) e.terminate(); });

  cmd('runDesignTimeBuild', (arg) => designTime(ws, arg, false));
  cmd('runDesignTimeBuildWithBinlog', (arg) => designTime(ws, arg, true));

  // Tasks of type "dotnet", for tasks.json and "Run Task".
  sub.push(vscode.tasks.registerTaskProvider('dotnet', {
    async provideTasks() {
      if (vscode.workspace.getConfiguration('dotnet').get('autoDetect') === 'off') return [];
      await ws.initialize();
      const out: vscode.Task[] = [];
      const files = [ws.solution?.file, ...(ws.solution?.projects.map((p) => p.path) ?? [])].filter(Boolean) as string[];
      for (const file of files) {
        for (const verb of ['build', 'clean', 'restore', 'test', 'publish', 'watch'] as const) out.push(taskFor(ws, { type: 'dotnet', task: verb, file: vscode.workspace.asRelativePath(file) }, file));
      }
      return out;
    },
    resolveTask(task) {
      const file = task.definition.file as string | undefined;
      const base = typeof task.scope === 'object' ? task.scope.uri.fsPath : vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      const full = file ? path.resolve(base ?? '', file) : ws.solution?.file || ws.solution?.projects[0]?.path;
      if (!full || !task.definition.task) return undefined;
      const resolved = taskFor(ws, task.definition as vscode.TaskDefinition & { task: string }, full);
      return new vscode.Task(task.definition, task.scope ?? vscode.TaskScope.Workspace, task.name, 'dotnet', resolved.execution, resolved.problemMatchers);
    },
  }));
}

function taskFor(ws: Workspace, def: vscode.TaskDefinition & { task: string }, file: string): vscode.Task {
  const verb = def.task;
  let args: string[];
  if (verb === 'watch') args = ['watch', '--project', file, 'run'];
  else if (verb === 'test') args = ['test', file, '-c', ws.configuration];
  else if (['build', 'clean', 'restore', 'publish', 'rebuild'].includes(verb)) args = buildArgs(verb as Verb, file, ws.configuration);
  else args = [verb, file];
  return dotnetTask(`${verb}: ${path.basename(file)}`, args, path.dirname(file), def);
}

/** The application to publish for a solution or a folder; asks when there are several. */
async function publishable(ws: Workspace, target: string): Promise<string | undefined> {
  const folder = fs.statSync(target).isDirectory() ? target : undefined;
  const apps = (await ws.projects()).filter((m) => /^(win)?exe$/i.test(m.outputType) && !m.isTest && (!folder || !path.relative(folder, m.file).startsWith('..')));
  if (!apps.length) { void vscode.window.showWarningMessage(t('No project in the solution produces an application to run.')); return undefined; }
  if (apps.length === 1) return apps[0].file;
  const pick = await vscode.window.showQuickPick(
    apps.map((m) => ({ label: m.name, description: vscode.workspace.asRelativePath(m.file), file: m.file })), { placeHolder: t('Which project do you want to publish?') });
  return pick?.file;
}

async function designTime(ws: Workspace, arg: unknown, withBinlog: boolean) {
  const given = fsPathOf(arg);
  const target = given ? await buildTarget(ws, arg) : (await ws.initialize(), ws.solution?.file || ws.solution?.projects[0]?.path);
  if (!target) return;
  const args = ['msbuild', target, '-restore', '-t:Compile', '-p:DesignTimeBuild=true', '-p:SkipCompilerExecution=true',
    '-p:ProvideCommandLineArgs=true', '-p:BuildingProject=false', `-p:Configuration=${ws.configuration}`];
  if (withBinlog) args.push(`-bl:${path.join(path.dirname(target), 'design-time.binlog')}`);
  const code = await execute(dotnetTask(`design-time build ${path.basename(target)}`, args, path.dirname(target)));
  if (code !== 0) { log().show(); void vscode.window.showWarningMessage(t('The design-time build failed. See the terminal for the errors.')); }
  else if (withBinlog) void vscode.window.showInformationMessage(t('Binary log written next to {0}', path.basename(target)));
  ws.refresh();
  return code === 0;
}
