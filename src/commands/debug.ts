import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as net from 'node:net';
import { Workspace } from '../state';
import { ProjectModel } from '../project';
import { parseLaunchSettings, LaunchProfile, splitArgs } from '../launch';
import { build, dotnetTask } from './build';
import { dotnetEnv, dotnetPath, run } from '../dotnet';
import { fail, fsPathOf, needSolution, pickProject, t } from '../ui';

type Mode = 'debug' | 'run' | 'stepInto';

export function profilesOf(project: string): LaunchProfile[] {
  const file = path.join(path.dirname(project), 'Properties', 'launchSettings.json');
  if (!fs.existsSync(file)) return [];
  try { return parseLaunchSettings(fs.readFileSync(file, 'utf8')); }
  catch (e) {
    void vscode.window.showWarningMessage(t('launchSettings.json of {0} is not valid JSON: {1}', path.basename(project), (e as Error).message));
    return [];
  }
}

const runnable = (m: ProjectModel) => /^(win)?exe$/i.test(m.outputType) && !m.isTest;

async function startupProject(ws: Workspace, ask = false): Promise<string | undefined> {
  if (!(await needSolution(ws))) return undefined;
  const saved = ws.startupProject;
  if (!ask && saved && ws.solution!.projects.some((p) => p.path === saved)) return saved;
  const candidates = (await ws.projects()).filter(runnable);
  if (!candidates.length) { void vscode.window.showWarningMessage(t('No project in the solution produces an application to run.')); return undefined; }
  if (candidates.length === 1) return candidates[0].file;
  const pick = await vscode.window.showQuickPick(
    candidates.map((m) => ({ label: m.name, description: vscode.workspace.asRelativePath(m.file), picked: m.file === saved, file: m.file })),
    { placeHolder: t('Select the startup project') });
  if (pick) await ws.setStartupProject(pick.file);
  return pick?.file;
}

/** The debugger configuration for one project, as launchSettings.json and the settings describe it. */
export async function launchConfiguration(ws: Workspace, project: string, mode: Mode, overrides: Record<string, any> = {}): Promise<vscode.DebugConfiguration> {
  const m = await ws.project(project);
  if (m.error) throw new Error(m.error);
  const all = profilesOf(project);
  const wanted = overrides.launchSettingsProfile ?? ws.profileFor(project);
  const profile = all.find((p) => p.name === wanted) ?? all.find((p) => p.commandName === 'Project') ?? all[0];
  const exe = profile?.commandName === 'Executable' && profile.executablePath;
  const console = vscode.workspace.getConfiguration('csharp').get<string>('debug.console', 'internalConsole');
  const env: Record<string, string> = { ...(m.isWeb ? { ASPNETCORE_ENVIRONMENT: 'Development' } : {}), ...profile?.env };
  const runtime = vscode.workspace.getConfiguration('dotnet').get<string>('projectRuntimePath');
  if (runtime) env.DOTNET_ROOT = runtime;
  const config: vscode.DebugConfiguration = {
    type: 'coreclr', request: 'launch', name: profile ? `${m.name} (${profile.name})` : m.name,
    program: exe ? path.resolve(m.dir, exe) : m.targetPath,
    args: profile?.args ?? [],
    cwd: profile?.workingDirectory ? path.resolve(m.dir, profile.workingDirectory) : m.dir,
    env, console, stopAtEntry: mode === 'stepInto' || vscode.workspace.getConfiguration('csharp').get('debug.stopAtEntry', false),
    justMyCode: vscode.workspace.getConfiguration('csharp').get('debug.justMyCode', true),
  };
  if (m.isWeb && profile?.launchBrowser) {
    const tail = profile.launchUrl ? `/${profile.launchUrl.replace(/^\//, '')}` : '';
    config.serverReadyAction = { action: 'openExternally', pattern: '\\bNow listening on:\\s+(https?://\\S+)', uriFormat: `%s${/^https?:/.test(profile.launchUrl ?? '') ? '' : tail}` };
  }
  return { ...config, ...overrides, type: 'coreclr' };
}

async function warnDebugType(m: ProjectModel) {
  if (!/^(full|pdbonly)$/i.test(m.debugType)) return;
  if (vscode.workspace.getConfiguration('dotnet').get('debug.suppressInvalidDebugTypeWarning', false)) return;
  void vscode.window.showWarningMessage(t('{0} uses DebugType "{1}". Breakpoints need DebugType "portable".', m.name, m.debugType));
}

/** Without a debugger nothing reads the output, so wait for the profile's port and then open the browser. */
async function openWhenListening(ws: Workspace, project: string, execution: vscode.TaskExecution) {
  const all = profilesOf(project);
  const profile = all.find((p) => p.name === ws.profileFor(project)) ?? all.find((p) => p.commandName === 'Project') ?? all[0];
  if (!profile?.launchBrowser || !profile.url) return;
  const first = profile.url.replace(/\/\/([*+]|0\.0\.0\.0)/, '//localhost');
  const url = new URL(first);
  for (let i = 0; i < 120 && vscode.tasks.taskExecutions.includes(execution); i++) {
    const open = await new Promise<boolean>((resolve) => {
      const socket = net.connect(Number(url.port || (url.protocol === 'https:' ? 443 : 80)), url.hostname);
      socket.once('connect', () => { socket.destroy(); resolve(true); });
      socket.once('error', () => resolve(false));
    });
    if (open) {
      const target = /^https?:/.test(profile.launchUrl ?? '') ? profile.launchUrl! : new URL(profile.launchUrl ?? '', url).toString();
      await vscode.env.openExternal(vscode.Uri.parse(target));
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

export async function launch(ws: Workspace, project: string, mode: Mode): Promise<boolean> {
  const m = await ws.project(project);
  if (m.error) throw new Error(m.error);
  if (!(await build(ws, 'build', project, [], true))) {
    void vscode.window.showErrorMessage(t('The build of {0} failed. Fix the errors in the Problems panel and start again.', m.name));
    return false;
  }
  const config = await launchConfiguration(ws, project, mode);
  if (mode === 'run') {
    // The open debugger has no reliable "no debugging" mode, so run the program itself.
    const isDll = /\.dll$/i.test(config.program);
    const task = dotnetTask(`run: ${m.name}`, [], config.cwd, { type: 'sharpbench', project }, config.env);
    task.execution = new vscode.ProcessExecution(isDll ? dotnetPath() : config.program, isDll ? [config.program, ...config.args] : config.args, { cwd: config.cwd, env: dotnetEnv(config.env) });
    task.problemMatchers = [];
    const execution = await vscode.tasks.executeTask(task);
    if (m.isWeb) void openWhenListening(ws, project, execution);
    return true;
  }
  await warnDebugType(m);
  return vscode.debug.startDebugging(vscode.workspace.getWorkspaceFolder(vscode.Uri.file(project)), config);
}

export function registerDebugCommands(ws: Workspace) {
  const sub = ws.context.subscriptions;
  const cmd = (id: string, f: (...a: any[]) => unknown) =>
    sub.push(vscode.commands.registerCommand(`sharpbench.${id}`, async (...a) => { try { return await f(...a); } catch (e) { fail(t('Run'), e); return false; } }));

  const projectLaunch = (mode: Mode) => async (arg?: unknown) => {
    const project = fsPathOf(arg) ? await pickProject(ws, arg, t('Which project?')) : await startupProject(ws);
    return project ? launch(ws, project, mode) : false;
  };
  cmd('debug.projectDebugLaunch', projectLaunch('debug'));
  cmd('debug.noDebugProjectLaunch', projectLaunch('run'));
  cmd('debug.stepIntoProjectLaunch', projectLaunch('stepInto'));

  const fileLaunch = (mode: Mode) => async (uri?: vscode.Uri) => {
    const file = uri?.fsPath ?? vscode.window.activeTextEditor?.document.uri.fsPath;
    await ws.initialize();
    let project = file ? ws.projectOf(file) : undefined;
    // A file in a library or test project runs the startup project instead.
    if (!project || !runnable(await ws.project(project))) project = await startupProject(ws);
    return project ? launch(ws, project, mode) : false;
  };
  cmd('debug.fileLaunch', fileLaunch('debug'));
  cmd('debug.noDebugFileLaunch', fileLaunch('run'));

  cmd('debug.selectStartupProject', async (arg) => {
    const clicked = fsPathOf(arg);
    await ws.initialize();
    if (clicked && ws.solution?.projects.some((p) => p.path === clicked) && runnable(await ws.project(clicked))) await ws.setStartupProject(clicked);
    else await startupProject(ws, true);
  });

  cmd('debug.selectLaunchConfiguration', async (arg) => {
    const project = fsPathOf(arg) ? await pickProject(ws, arg, t('Which project?')) : await startupProject(ws);
    if (!project) return;
    const all = profilesOf(project);
    if (!all.length) return void vscode.window.showInformationMessage(t('{0} has no launch profiles. Add Properties/launchSettings.json to define them.', path.basename(project)));
    const current = ws.profileFor(project);
    const pick = await vscode.window.showQuickPick(
      all.map((p) => ({ label: p.name, description: p.name === current ? t('current') : p.url ?? '' })), { placeHolder: t('Select a launch profile') });
    if (pick) await ws.setProfile(project, pick.label);
  });

  cmd('debug.selectLaunchTargetFramework', async (arg) => {
    const project = fsPathOf(arg) ? await pickProject(ws, arg, t('Which project?')) : await startupProject(ws);
    if (!project) return;
    const m = await ws.project(project);
    if (m.targetFrameworks.length < 2) return void vscode.window.showInformationMessage(t('{0} targets only {1}.', m.name, m.targetFrameworks[0] ?? '?'));
    const pick = await vscode.window.showQuickPick(m.targetFrameworks, { placeHolder: t('Select the target framework to run') });
    if (pick) { await ws.setFramework(project, pick); ws.refresh(); }
  });

  cmd('debug.debugProperties', async (arg) => {
    const project = fsPathOf(arg) ? await pickProject(ws, arg, t('Which project?')) : await startupProject(ws);
    if (!project) return;
    const file = path.join(path.dirname(project), 'Properties', 'launchSettings.json');
    if (!fs.existsSync(file)) {
      const create = t('Create');
      if (await vscode.window.showInformationMessage(t('This project has no launchSettings.json. Create one?'), create) !== create) return;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const name = path.basename(project).replace(/\.\w+proj$/i, '');
      fs.writeFileSync(file, JSON.stringify({ $schema: 'https://json.schemastore.org/launchsettings.json', profiles: { [name]: { commandName: 'Project', commandLineArgs: '', environmentVariables: {} } } }, null, 2) + '\n');
    }
    await vscode.window.showTextDocument(vscode.Uri.file(file));
  });

  // "dotnet watch" applies code changes to the running app; it runs without the debugger.
  let watch: vscode.TaskExecution | undefined;
  cmd('debug.hotReload', async (arg) => {
    if (watch && vscode.tasks.taskExecutions.includes(watch)) return void (await vscode.commands.executeCommand('sharpbench.debug.showHotReloadPanel'));
    const project = fsPathOf(arg) ? await pickProject(ws, arg, t('Which project?')) : await startupProject(ws);
    if (!project) return;
    // Hot Reload starts its own copy of the app, which would collide with the one being debugged.
    const session = vscode.debug.activeDebugSession;
    if (session?.type === 'coreclr') {
      const stop = t('Stop Debugging and Start Hot Reload');
      if (await vscode.window.showWarningMessage(t('Hot Reload runs without the debugger.'), { modal: true }, stop) !== stop) return;
      await vscode.debug.stopDebugging(session);
    }
    const c = vscode.workspace.getConfiguration('csharp');
    const verbosity = c.get('debug.hotReloadVerbosity', 'minimal');
    const args = ['watch', ...(verbosity === 'minimal' ? [] : ['--verbose']), '--project', project];
    if (!c.get('debug.hotReloadOnSave', true)) args.push('--no-hot-reload');
    const profile = ws.profileFor(project);
    args.push('run', ...(profile ? ['--launch-profile', profile] : []));
    await vscode.workspace.saveAll(false);
    const task = dotnetTask(`Hot Reload: ${path.basename(project)}`, args, path.dirname(project), { type: 'sharpbench', watch: project }, { DOTNET_WATCH_RESTART_ON_RUDE_EDIT: 'true' });
    task.problemMatchers = [];
    task.isBackground = true;
    watch = await vscode.tasks.executeTask(task);
  });
  cmd('debug.showHotReloadPanel', () => vscode.commands.executeCommand('workbench.action.terminal.focus'));

  // F5 with no launch.json, launch.json entries of type "dotnet", and the Run and Debug pickers.
  const provider: vscode.DebugConfigurationProvider = {
    async resolveDebugConfiguration(_folder, config) {
      // F5 with no launch.json arrives with no request: from nothing, or with only the chosen debugger type.
      const empty = !config.request && !config.program;
      if (!empty && !(config.type === 'dotnet' && config.request === 'launch')) return config;
      try {
        await ws.initialize();
        let project = config.projectPath as string | undefined;
        if (!project) project = await startupProject(ws);
        if (!project) return undefined;
        if (!(await build(ws, 'build', project, [], true))) {
          void vscode.window.showErrorMessage(t('The build of {0} failed. Fix the errors in the Problems panel and start again.', path.basename(project)));
          return undefined;
        }
        const { projectPath, type, name, request, ...rest } = config;
        if (typeof rest.args === 'string') rest.args = splitArgs(rest.args);
        return await launchConfiguration(ws, project, 'debug', { ...rest, ...(name ? { name } : {}) });
      } catch (e) { fail(t('Run'), e); return undefined; }
    },
    async provideDebugConfigurations() {
      await ws.initialize();
      const out: vscode.DebugConfiguration[] = [];
      for (const m of (await ws.projects()).filter(runnable)) {
        const profiles = profilesOf(m.file).filter((p) => p.commandName === 'Project');
        for (const p of profiles.length ? profiles : [undefined]) {
          out.push({ type: 'dotnet', request: 'launch', name: p ? `C#: ${m.name} (${p.name})` : `C#: ${m.name}`, projectPath: m.file, ...(p ? { launchSettingsProfile: p.name } : {}) });
        }
      }
      return out;
    },
  };
  sub.push(vscode.debug.registerDebugConfigurationProvider('dotnet', provider));
  // ".NET 5+ and .NET Core" is what the debugger picker offers first.
  sub.push(vscode.debug.registerDebugConfigurationProvider('coreclr', { resolveDebugConfiguration: (f, c) => (c.request || c.program ? c : provider.resolveDebugConfiguration!(f, c)) }));
  sub.push(vscode.debug.registerDebugConfigurationProvider('dotnet', provider, vscode.DebugConfigurationProviderTriggerKind.Dynamic));
}
