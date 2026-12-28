import * as vscode from 'vscode';
import { spawn, ChildProcess } from 'node:child_process';

let channel: vscode.LogOutputChannel;
export function log(): vscode.LogOutputChannel {
  return (channel ??= vscode.window.createOutputChannel('Sharp Bench', { log: true }));
}
export const logLines: string[] = [];
export function trace(line: string) {
  logLines.push(`${new Date().toISOString()} ${line}`);
  if (logLines.length > 5000) logLines.shift();
  log().info(line);
}

export function dotnetPath(forTests = false): string {
  const c = vscode.workspace.getConfiguration('dotnet');
  return (forTests && c.get<string>('testWindow.dotnetPath')) || c.get<string>('projectSdkPath') || 'dotnet';
}

/** Environment for everything the extension starts. English output keeps parsing stable. */
export function dotnetEnv(extra: Record<string, string> = {}): Record<string, string> {
  const runtime = vscode.workspace.getConfiguration('dotnet').get<string>('projectRuntimePath');
  return {
    DOTNET_CLI_UI_LANGUAGE: 'en',
    DOTNET_NOLOGO: '1',
    DOTNET_CLI_TELEMETRY_OPTOUT: '1',
    ...(runtime ? { DOTNET_ROOT: runtime } : {}),
    ...extra,
  };
}

export interface Result { code: number; stdout: string; stderr: string }

export function killTree(child: ChildProcess) {
  if (child.pid === undefined || child.exitCode !== null) return;
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/t', '/f']);
  else {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill(); }
  }
}

const live = new Set<ChildProcess>();
/** Children run in their own process group, so they outlive the window unless it takes them along. */
export function track(child: ChildProcess) {
  live.add(child);
  child.on('close', () => live.delete(child));
}
export function killAll() { live.forEach(killTree); }

export interface RunOptions {
  cwd?: string;
  env?: Record<string, string>;
  token?: vscode.CancellationToken;
  onData?: (text: string) => void;
  exe?: string;
  quiet?: boolean;
  timeoutMs?: number;
}

export function run(args: string[], o: RunOptions = {}): Promise<Result> {
  const exe = o.exe ?? dotnetPath();
  if (!o.quiet) trace(`> ${exe} ${args.join(' ')}`);
  return new Promise((resolve) => {
    const child = spawn(exe, args, {
      cwd: o.cwd,
      env: { ...process.env, ...dotnetEnv(o.env) },
      detached: process.platform !== 'win32',
    });
    track(child);
    let stdout = '', stderr = '';
    const timer = o.timeoutMs ? setTimeout(() => killTree(child), o.timeoutMs) : undefined;
    const sub = o.token?.onCancellationRequested(() => killTree(child));
    if (o.token?.isCancellationRequested) killTree(child);
    child.stdout.on('data', (d) => { stdout += d; o.onData?.(String(d)); });
    child.stderr.on('data', (d) => { stderr += d; o.onData?.(String(d)); });
    const done = (code: number) => {
      if (timer) clearTimeout(timer);
      sub?.dispose();
      resolve({ code, stdout, stderr });
    };
    child.on('error', (e) => { stderr += e.message; done(127); });
    child.on('close', (code) => done(code ?? 1));
  });
}

/** Runs dotnet and throws a readable error when it fails. */
export async function dotnet(args: string[], o: RunOptions = {}): Promise<string> {
  const r = await run(args, o);
  if (r.code !== 0) {
    const text = (r.stderr.trim() || r.stdout.trim()).split('\n').slice(-6).join('\n');
    trace(text);
    if (r.code === 127) throw new Error(vscode.l10n.t('The .NET SDK was not found. Install it, or set "dotnet.projectSdkPath" to the dotnet executable.'));
    throw new Error(text || `dotnet ${args[0]} exited with ${r.code}`);
  }
  return r.stdout;
}

export async function installedRuntimeMajors(): Promise<number[]> {
  const r = await run(['--list-runtimes'], { quiet: true, exe: dotnetPath(true) });
  return [...new Set([...r.stdout.matchAll(/^Microsoft\.NETCore\.App (\d+)\./gm)].map((m) => Number(m[1])))];
}
