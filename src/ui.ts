// Shared helpers that turn a command argument (tree node, explorer URI or nothing) into a target.
import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Workspace } from './state';
import { Node } from './tree';
import { log, trace } from './dotnet';
import { isSolutionFile } from './solution';

export const t = vscode.l10n.t;

export function fsPathOf(arg: unknown): string | undefined {
  if (arg instanceof Node) return arg.value || arg.project;
  if (arg instanceof vscode.Uri) return arg.fsPath;
  return undefined;
}

export async function needSolution(ws: Workspace): Promise<boolean> {
  await ws.initialize();
  if (ws.solution) return true;
  const create = t('New Project…');
  if (await vscode.window.showWarningMessage(t('No .NET solution or project in this folder.'), create) === create) {
    await vscode.commands.executeCommand('sharpbench.addNewProject');
  }
  return false;
}

export async function pickProject(ws: Workspace, arg: unknown, placeHolder: string, filter?: (p: string) => Promise<boolean> | boolean): Promise<string | undefined> {
  await ws.initialize();
  const from = arg instanceof Node ? arg.project : fsPathOf(arg);
  if (from) {
    if (/\.\w+proj$/i.test(from)) return from;
    if (fs.existsSync(from) && fs.statSync(from).isDirectory()) {
      const inside = ws.solution?.projects.find((p) => path.dirname(p.path) === from)?.path;
      if (inside) return inside;
    }
    const owner = ws.projectOf(from);
    if (owner) return owner;
  }
  if (!(await needSolution(ws))) return undefined;
  const items: (vscode.QuickPickItem & { file: string })[] = [];
  for (const p of ws.solution!.projects) {
    if (filter && !(await filter(p.path))) continue;
    items.push({ label: path.basename(p.path).replace(/\.\w+proj$/i, ''), description: vscode.workspace.asRelativePath(p.path), file: p.path });
  }
  if (!items.length) { void vscode.window.showWarningMessage(t('No project in the solution can be used for this.')); return undefined; }
  if (items.length === 1) return items[0].file;
  return (await vscode.window.showQuickPick(items, { placeHolder }))?.file;
}

/** A solution or project to build: the clicked one, else the open solution. */
export async function buildTarget(ws: Workspace, arg: unknown): Promise<string | undefined> {
  await ws.initialize();
  // A solution folder is not a file; it is built through a solution filter (commands/build.ts).
  const from = arg instanceof Node ? (arg.kind === 'Solution' ? arg.value : arg.project) : fsPathOf(arg);
  if (from) {
    if (isSolutionFile(from) || /\.\w+proj$/i.test(from)) return from;
    const project = ws.solution?.projects.find((p) => path.dirname(p.path) === from)?.path;
    if (project) return project;
    if (fs.existsSync(from) && fs.statSync(from).isDirectory()) return from;
    const owner = ws.projectOf(from);
    if (owner) return owner;
  }
  if (!(await needSolution(ws))) return undefined;
  if (ws.solution!.file) return ws.solution!.file;
  return pickProject(ws, undefined, t('Which project?'));
}

export function fail(what: string, e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
  trace(`${what}: ${message}`);
  void vscode.window.showErrorMessage(`${what}: ${message.split('\n').slice(-2).join(' ')}`, t('Show Output')).then((a) => a && log().show());
}

export function progress<T>(title: string, f: (token: vscode.CancellationToken) => Promise<T>): Thenable<T> {
  return vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title, cancellable: true }, (_p, token) => f(token));
}
