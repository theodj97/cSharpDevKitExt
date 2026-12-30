// The language service and the debugger come from a C# extension: whichever the editor's gallery offers.
import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { log, trace } from './dotnet';
import { candidates } from './candidates';

export { candidates };

export function csharpExtension(): vscode.Extension<unknown> | undefined {
  return candidates(vscode.env.appName).map((id) => vscode.extensions.getExtension(id)).find(Boolean);
}

/** The debug engine inside the C# extension, once it has downloaded it. */
export function debuggerFile(extensionPath: string): string | undefined {
  const root = path.join(extensionPath, '.debugger');
  const names = new Set(['netcoredbg', 'netcoredbg.exe', 'vsdbg', 'vsdbg.exe', 'vsdbg-ui', 'vsdbg-ui.exe']);
  const find = (dir: string, depth: number): string | undefined => {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return undefined; }
    const hit = entries.find((e) => e.isFile() && names.has(e.name));
    if (hit) return path.join(dir, hit.name);
    if (depth > 0) for (const e of entries) if (e.isDirectory()) { const inside = find(path.join(dir, e.name), depth - 1); if (inside) return inside; }
    return undefined;
  };
  return find(root, 2);
}

/** Without a C# extension there is no IntelliSense and no debugger, so say it and offer one. */
export async function offerCSharpExtension() {
  if (csharpExtension()) return;
  const install = vscode.l10n.t('Install');
  const pick = await vscode.window.showWarningMessage(vscode.l10n.t('IntelliSense and debugging need a C# extension, and none is installed.'), install);
  if (pick !== install) return;
  for (const id of candidates(vscode.env.appName)) {
    try {
      await vscode.commands.executeCommand('workbench.extensions.installExtension', id);
      return;
    } catch (e) {
      trace(`install ${id}: ${e}`);
      // The user said no in the editor's own dialog: do not try another extension behind their back.
      if (e instanceof vscode.CancellationError || /cancell?ed/i.test(String(e))) return;
    }
  }
  log().show();
  await vscode.commands.executeCommand('workbench.extensions.search', 'csharp');
}
