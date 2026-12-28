// Pure parsing of solution files; no vscode import, so it is unit tested directly.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { XMLParser } from 'fast-xml-parser';

export interface SolutionProject { path: string; folder: string }
export interface Solution {
  file: string;
  /** Solution folder paths such as "src/tools"; empty solutions folders included. */
  folders: string[];
  /** Loose files kept in the solution, such as README.md under "Solution Items". */
  files: SolutionProject[];
  projects: SolutionProject[];
  configurations: string[];
}

const PROJECT = /\.(cs|fs|vb)proj$/i;
export const isSolutionFile = (f: string) => /\.(sln|slnx|slnf)$/i.test(f);
const resolveFrom = (file: string, rel: string) => path.resolve(path.dirname(file), rel.replace(/\\/g, '/'));

export function parseSln(file: string, text: string): Solution {
  const entries = new Map<string, { name: string; rel: string; isFolder: boolean }>();
  const re = /^Project\("\{([^}]+)\}"\)\s*=\s*"([^"]*)",\s*"([^"]*)",\s*"\{([^}]+)\}"/gm;
  for (const m of text.matchAll(re)) {
    entries.set(m[4].toUpperCase(), { name: m[2], rel: m[3], isFolder: m[1].toUpperCase() === '2150E333-8FDC-42A3-9474-1A3956D46DE8' });
  }
  const parent = new Map<string, string>();
  const nested = /GlobalSection\(NestedProjects\)[^\n]*\n([\s\S]*?)EndGlobalSection/.exec(text);
  for (const m of nested?.[1].matchAll(/\{([^}]+)\}\s*=\s*\{([^}]+)\}/g) ?? []) parent.set(m[1].toUpperCase(), m[2].toUpperCase());
  const folderPath = (id: string | undefined): string => {
    const names: string[] = [];
    for (let i = 0; id && entries.has(id) && i < 50; id = parent.get(id), i++) names.unshift(entries.get(id)!.name);
    return names.join('/');
  };
  const configs = new Set<string>();
  const section = /GlobalSection\(SolutionConfigurationPlatforms\)[^\n]*\n([\s\S]*?)EndGlobalSection/.exec(text);
  for (const m of section?.[1].matchAll(/^\s*([^|=\n]+)\|/gm) ?? []) configs.add(m[1].trim());
  const out: Solution = { file, folders: [], projects: [], files: [], configurations: [...configs] };
  for (const m of text.matchAll(/^Project\([^\n]*"\{([^}]+)\}"\s*\n\s*ProjectSection\(SolutionItems\)[^\n]*\n([\s\S]*?)EndProjectSection/gm)) {
    for (const item of m[2].matchAll(/^\s*([^=\n]+?)\s*=/gm)) out.files.push({ path: resolveFrom(file, item[1]), folder: folderPath(m[1].toUpperCase()) });
  }
  for (const [id, e] of entries) {
    if (e.isFolder) out.folders.push(folderPath(id));
    else if (PROJECT.test(e.rel)) out.projects.push({ path: resolveFrom(file, e.rel), folder: folderPath(parent.get(id)) });
  }
  return withDefaults(out);
}

export function parseSlnx(file: string, text: string): Solution {
  const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '', isArray: (n) => ['Project', 'Folder', 'BuildType', 'File'].includes(n) }).parse(text);
  if (xml.Solution === undefined) throw new Error('Not a .slnx file: no <Solution> element');
  const root = xml.Solution || {};
  const out: Solution = { file, folders: [], projects: [], files: [], configurations: [] };
  const add = (list: any[] | undefined, folder: string) => {
    for (const p of list ?? []) if (p.Path && PROJECT.test(p.Path)) out.projects.push({ path: resolveFrom(file, p.Path), folder });
  };
  add(root.Project, '');
  for (const f of root.Folder ?? []) {
    const name = String(f.Name ?? '').replace(/^\/|\/$/g, '');
    const parts = name.split('/');
    for (let i = 1; i <= parts.length; i++) {
      const p = parts.slice(0, i).join('/');
      if (!out.folders.includes(p)) out.folders.push(p);
    }
    add(f.Project, name);
    for (const item of f.File ?? []) if (item.Path) out.files.push({ path: resolveFrom(file, item.Path), folder: name });
  }
  out.configurations = (root.Configurations?.BuildType ?? []).map((b: any) => b.Name).filter(Boolean);
  return withDefaults(out);
}

function withDefaults(s: Solution): Solution {
  if (!s.configurations.length) s.configurations = ['Debug', 'Release'];
  return s;
}

export function parseSolution(file: string, read: (f: string) => string = (f) => fs.readFileSync(f, 'utf8')): Solution {
  const text = read(file).replace(/^\uFEFF/, '');
  if (/\.slnx$/i.test(file)) return parseSlnx(file, text);
  if (/\.slnf$/i.test(file)) {
    const json = JSON.parse(text).solution;
    const base = parseSolution(resolveFrom(file, json.path), read);
    const wanted = new Set((json.projects as string[]).map((p) => resolveFrom(base.file, p)));
    const projects = base.projects.filter((p) => wanted.has(p.path));
    const folders = base.folders.filter((f) => projects.some((p) => p.folder === f || p.folder.startsWith(f + '/')));
    return { file, folders, projects, files: base.files.filter((x) => folders.includes(x.folder)), configurations: base.configurations };
  }
  return parseSln(file, text);
}
