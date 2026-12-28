import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Workspace } from '../state';
import { Tests } from '../tests/controller';
import { dotnet, logLines, run } from '../dotnet';
import { fail, pickProject, t } from '../ui';
import { parseJsonc } from '../launch';

const CSHARP = 'muhammad-sammy.csharp';

export const secretsFile = (id: string) => (process.platform === 'win32'
  ? path.join(process.env.APPDATA ?? '', 'Microsoft', 'UserSecrets', id, 'secrets.json')
  : path.join(os.homedir(), '.microsoft', 'usersecrets', id, 'secrets.json'));

interface Check { ok: boolean; title: string; detail: string }

export async function healthChecks(ws: Workspace): Promise<Check[]> {
  await ws.initialize();
  const out: Check[] = [];
  const sdks = await run(['--list-sdks'], { quiet: true });
  const list = sdks.code === 0 ? sdks.stdout.trim().split('\n').filter(Boolean) : [];
  out.push({ ok: list.length > 0, title: t('.NET SDK'), detail: list.length ? list.map((l) => l.split(' ')[0]).join(', ') : t('Not found. Install it from https://dotnet.microsoft.com/download or set "dotnet.projectSdkPath".') });
  const csharp = vscode.extensions.getExtension(CSHARP);
  out.push({ ok: !!csharp, title: t('C# extension (language service and debugger)'), detail: csharp ? `${CSHARP} ${csharp.packageJSON.version}` : t('Not installed. Install "{0}" from the Extensions view.', CSHARP) });
  if (csharp) {
    const debuggerFile = path.join(csharp.extensionPath, '.debugger', 'netcoredbg', process.platform === 'win32' ? 'netcoredbg.exe' : 'netcoredbg');
    out.push({ ok: fs.existsSync(debuggerFile), title: t('Debugger (netcoredbg)'), detail: fs.existsSync(debuggerFile) ? debuggerFile : t('Not downloaded yet. Open a C# file once, or reinstall the C# extension.') });
  }
  const runtimes = [...(await run(['--list-runtimes'], { quiet: true })).stdout.matchAll(/^(\S+) (\d+\.\d+\.\d+)/gm)];
  const projects = await ws.projects();
  out.push({ ok: !!ws.solution, title: t('Solution'), detail: ws.solution ? (ws.solution.file || t('No solution file: {0} projects found in the folder.', projects.length)) : t('No solution or project found. Run "New Project".') });
  for (const m of projects) {
    const missing = m.targetFrameworks.filter((f) => {
      const major = /^net(\d+)\.\d/.exec(f)?.[1];
      return major && !runtimes.some((r) => r[1] === 'Microsoft.NETCore.App' && r[2].startsWith(major + '.'));
    });
    out.push({
      ok: !m.error && !missing.length, title: m.name,
      detail: m.error ?? (missing.length ? t('Runtime missing for {0}. Install that .NET runtime.', missing.join(', ')) : m.targetFrameworks.join(', ')),
    });
  }
  const sources = await run(['nuget', 'list', 'source'], { cwd: vscode.workspace.workspaceFolders?.[0]?.uri.fsPath, quiet: true });
  const enabled = sources.stdout.split('\n').filter((l) => /\[Enabled\]/.test(l)).length;
  out.push({ ok: enabled > 0, title: t('NuGet sources'), detail: t('{0} enabled', enabled) });
  const override = vscode.workspace.getConfiguration('dotnet').get<string>('projectRuntimePath');
  if (override) out.push({ ok: fs.existsSync(override), title: 'dotnet.projectRuntimePath', detail: override });
  return out;
}

const html = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export function registerMiscCommands(ws: Workspace, tests: Tests) {
  const sub = ws.context.subscriptions;
  const cmd = (id: string, f: (...a: any[]) => unknown) =>
    sub.push(vscode.commands.registerCommand(`sharpbench.${id}`, async (...a) => { try { return await f(...a); } catch (e) { fail(t('Sharp Bench'), e); } }));

  cmd('manageUserSecrets', async (arg) => {
    const project = await pickProject(ws, arg, t('User secrets of which project?'));
    if (!project) return;
    let m = await ws.project(project);
    if (!m.userSecretsId) {
      await dotnet(['user-secrets', 'init', '--project', project], { cwd: m.dir });
      ws.refresh();
      m = await ws.project(project);
    }
    if (!m.userSecretsId) throw new Error(t('Could not set a UserSecretsId in {0}.', path.basename(project)));
    const file = secretsFile(m.userSecretsId);
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, '{\n  // "Section:Key": "value"\n}\n', { mode: 0o600 });
    }
    await vscode.window.showTextDocument(vscode.Uri.file(file));
  });

  let panel: vscode.WebviewPanel | undefined;
  async function health() {
    if (!panel) {
      panel = vscode.window.createWebviewPanel('sharpbench.health', t('C# Health Check'), vscode.ViewColumn.Active, { enableCommandUris: ['sharpbench.checkHealth'] });
      panel.onDidDispose(() => (panel = undefined));
    } else panel.reveal();
    const page = (body: string) => `<!DOCTYPE html><html lang="${vscode.env.language}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>
body{font-family:var(--vscode-font-family);padding:0 1rem;max-width:52rem}li{list-style:none;display:grid;grid-template-columns:2rem 1fr;padding:.5rem 0;border-bottom:1px solid var(--vscode-widget-border,#8884)}ul{padding:0}
.ok{color:var(--vscode-testing-iconPassed,#3a3)}.bad{color:var(--vscode-testing-iconFailed,#c33)}small{color:var(--vscode-descriptionForeground);word-break:break-all}a{color:var(--vscode-textLink-foreground)}</style></head><body><h1>${html(t('C# Health Check'))}</h1>${body}</body></html>`;
    panel.webview.html = page(`<p>${html(t('Checking…'))}</p>`);
    const checks = await healthChecks(ws);
    const bad = checks.filter((c) => !c.ok).length;
    panel.webview.html = page(`<p>${html(bad ? t('{0} things need attention.', bad) : t('Everything looks good.'))} <a href="command:sharpbench.checkHealth">${html(t('Check again'))}</a></p><ul>${checks.map((c) =>
      `<li><span class="${c.ok ? 'ok' : 'bad'}" aria-label="${c.ok ? 'OK' : 'Error'}">${c.ok ? '✔' : '✘'}</span><span><strong>${html(c.title)}</strong><br><small>${html(c.detail)}</small></span></li>`).join('')}</ul>`);
  }
  cmd('checkHealth', health);
  cmd('checkDotnetRequirements', health);
  cmd('showFailedProjectInDoctor', health);
  cmd('resolveDegradedEditor', async () => { await ws.reload(); await health(); });

  cmd('collectLogs', async () => {
    const info = await run(['--info'], { quiet: true });
    const checks = await healthChecks(ws);
    const text = [`Sharp Bench ${ws.context.extension.packageJSON.version} on VS Code ${vscode.version}, ${process.platform} ${os.release()}`,
      '', '## dotnet --info', info.stdout || info.stderr, '## Health', ...checks.map((c) => `${c.ok ? 'ok ' : 'BAD'} ${c.title}: ${c.detail}`),
      '', '## Settings', JSON.stringify(vscode.workspace.getConfiguration('dotnet'), null, 1), '', '## Log', ...logLines].join('\n');
    const target = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.file(path.join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? os.homedir(), 'sharp-bench-log.txt')),
      title: t('Save the log. It contains paths from this machine; read it before sharing.'),
    });
    if (target) {
      await vscode.workspace.fs.writeFile(target, Buffer.from(text));
      await vscode.window.showTextDocument(target);
    }
  });

  cmd('openCoverageReport', async () => {
    let file = tests.lastReport && fs.existsSync(tests.lastReport) ? tests.lastReport : undefined;
    if (!file) {
      const chosen = await vscode.window.showOpenDialog({ filters: { Cobertura: ['xml'] }, openLabel: t('Open report'), title: t('No coverage run yet. Open a Cobertura report, or use "Run with Coverage" in the Test Explorer.') });
      file = chosen?.[0].fsPath;
    }
    if (file) await vscode.window.showTextDocument(vscode.Uri.file(file));
  });

  cmd('openSettings', () => vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${ws.context.extension.id}`));
}
