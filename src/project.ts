import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { run } from './dotnet';

export interface Item { path: string; link?: string; dependentUpon?: string }
export interface ProjectModel {
  file: string;
  name: string;
  dir: string;
  targetFrameworks: string[];
  targetPath: string;
  outputType: string;
  isTest: boolean;
  isWeb: boolean;
  userSecretsId: string;
  debugType: string;
  files: Item[];
  packages: { name: string; version: string }[];
  projectRefs: string[];
  frameworks: string[];
  /** NuGet packages have not been restored yet. */
  needsRestore: boolean;
  error?: string;
}

const TEST_PACKAGES = /^(microsoft\.net\.test\.sdk|xunit(\.v3)?|nunit|mstest(\.testframework)?|tunit)$/i;

const ITEMS = 'Compile,Content,None,EmbeddedResource,PackageReference,PackageVersion,ProjectReference,FrameworkReference';
const PROPS = 'TargetFramework,TargetFrameworks,TargetPath,OutputType,UserSecretsId,IsTestProject,UsingMicrosoftNETSdkWeb,DebugType';

const cache = new Map<string, Promise<ProjectModel>>();
export function invalidate(file?: string) {
  if (file) { for (const k of [...cache.keys()]) if (k.startsWith(file + '|')) cache.delete(k); }
  else cache.clear();
}

let active = 0;
const waiting: (() => void)[] = [];
async function limited<T>(f: () => Promise<T>): Promise<T> {
  if (active >= 4) await new Promise<void>((r) => waiting.push(r));
  active++;
  try { return await f(); } finally { active--; waiting.shift()?.(); }
}

async function query(file: string, config: string, tfm: string) {
  const args = ['msbuild', file, `-getItem:${ITEMS}`, `-getProperty:${PROPS}`, `-p:Configuration=${config}`];
  if (tfm) args.push(`-p:TargetFramework=${tfm}`);
  const r = await run(args, { cwd: path.dirname(file), quiet: true, timeoutMs: 120000 });
  if (r.code === 127) throw new Error(vscode.l10n.t('The .NET SDK was not found. Install it, or set "dotnet.projectSdkPath" to the dotnet executable.'));
  if (r.code !== 0) throw new Error((r.stdout + r.stderr).split('\n').find((l) => /error/i.test(l)) ?? (r.stderr || r.stdout).trim());
  return JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
}

/** Evaluates a project with MSBuild itself, so the view shows what the build sees. */
export function loadProject(file: string, config = 'Debug', tfm = ''): Promise<ProjectModel> {
  const key = `${file}|${config}|${tfm}`;
  let p = cache.get(key);
  if (!p) {
    p = limited(() => evaluate(file, config, tfm));
    cache.set(key, p);
  }
  return p;
}

async function evaluate(file: string, config: string, tfm: string): Promise<ProjectModel> {
  const dir = path.dirname(file);
  const model: ProjectModel = {
    file, dir, name: path.basename(file).replace(/\.\w+proj$/i, ''),
    targetFrameworks: [], targetPath: '', outputType: '', isTest: false, isWeb: false,
    userSecretsId: '', debugType: '', files: [], packages: [], projectRefs: [], frameworks: [], needsRestore: false,
  };
  try {
    if (!fs.existsSync(file)) throw new Error('Project file not found');
    let j = await query(file, config, tfm);
    const list = String(j.Properties.TargetFrameworks || '').split(';').map((s) => s.trim()).filter(Boolean);
    // A multi-targeting project has no single TargetPath until a framework is chosen.
    if (!tfm && list.length) j = await query(file, config, list[0]);
    const P = j.Properties;
    model.targetFrameworks = list.length ? list : [P.TargetFramework].filter(Boolean);
    model.targetPath = P.TargetPath;
    model.outputType = P.OutputType;
    model.isTest = /^true$/i.test(P.IsTestProject);
    model.isWeb = /^true$/i.test(P.UsingMicrosoftNETSdkWeb);
    model.userSecretsId = P.UserSecretsId;
    model.debugType = P.DebugType;
    const seen = new Set<string>();
    for (const kind of ['Compile', 'Content', 'None', 'EmbeddedResource']) {
      for (const i of j.Items[kind] ?? []) {
        const full = path.resolve(dir, String(i.Identity).replace(/\\/g, '/'));
        const rel = path.relative(dir, full);
        if (seen.has(full) || /^(bin|obj)[\\/]/i.test(rel)) continue;
        if ((rel.startsWith('..') || path.isAbsolute(rel)) && !i.Link) continue;
        seen.add(full);
        model.files.push({ path: full, link: i.Link || undefined, dependentUpon: i.DependentUpon || undefined });
      }
    }
    const central = new Map<string, string>((j.Items.PackageVersion ?? []).map((i: any) => [i.Identity.toLowerCase(), i.Version]));
    model.packages = (j.Items.PackageReference ?? [])
      .filter((i: any) => !/^true$/i.test(i.IsImplicitlyDefined))
      .map((i: any) => ({ name: i.Identity, version: i.VersionOverride || i.Version || central.get(i.Identity.toLowerCase()) || '' }));
    model.projectRefs = (j.Items.ProjectReference ?? []).map((i: any) => path.resolve(dir, i.Identity.replace(/\\/g, '/')));
    model.frameworks = (j.Items.FrameworkReference ?? []).map((i: any) => i.Identity);
    // IsTestProject comes from a NuGet package, so it is missing until the first restore.
    model.isTest ||= model.packages.some((p) => TEST_PACKAGES.test(p.name)) || /^MSTest\.Sdk/i.test(sdkOf(file));
    model.needsRestore = model.packages.length + model.projectRefs.length > 0 && !fs.existsSync(path.join(dir, 'obj', 'project.assets.json'));
  } catch (e) {
    model.error = (e as Error).message;
  }
  return model;
}

function sdkOf(file: string): string {
  try { return /<Project[^>]*\bSdk="([^"]+)"/.exec(fs.readFileSync(file, 'utf8'))?.[1] ?? ''; } catch { return ''; }
}
