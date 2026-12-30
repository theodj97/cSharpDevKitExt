// Solution folders: `dotnet sln` cannot create, rename or remove one, so these edit the solution text.
// Pure (text in, text out) so they are unit tested and checked against the real `dotnet sln`.
// A folder is addressed by its path of names, such as "src/tools". Project files on disk are never touched.

const FOLDER_TYPE = '2150E333-8FDC-42A3-9474-1A3956D46DE8';

export class FolderError extends Error {
  constructor(readonly reason: 'exists' | 'missing') { super(reason); }
}

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unescapeXml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const eolOf = (text: string) => (text.includes('\r\n') ? '\r\n' : '\n');
const inside = (path: string, folder: string) => path === folder || path.startsWith(folder + '/');
const joined = (parent: string, name: string) => (parent ? `${parent}/${name}` : name);
const parentOf = (path: string) => path.split('/').slice(0, -1).join('/');

// ---- .slnx ----------------------------------------------------------------

/** A <Folder> element with its indentation and line break. Folder elements never nest in .slnx. */
const SLNX_FOLDER = /[ \t]*<Folder\b[^>]*?\bName\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*?(?:\/>|(?<!\/)>[\s\S]*?<\/Folder>)[ \t]*(?:\r?\n)?/g;
const slnxPath = (name: string) => unescapeXml(name).replace(/^\/+|\/+$/g, '');

/** The same text with comments blanked out, so that offsets still match and nothing inside them is found. */
const uncommented = (text: string) => text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\r\n]/g, ' '));

interface Element { start: number; end: number; name: string; path: string }

const slnxElements = (text: string): Element[] => [...uncommented(text).matchAll(SLNX_FOLDER)].map((m) => ({
  start: m.index!, end: m.index! + m[0].length, name: m[1] ?? m[2], path: slnxPath(m[1] ?? m[2]),
}));

/** Rewrites the given spans, last first, leaving everything else byte for byte. */
const splice = (text: string, spans: { start: number; end: number; with: string }[]) =>
  [...spans].sort((a, b) => b.start - a.start).reduce((out, s) => out.slice(0, s.start) + s.with + out.slice(s.end), text);

function slnxFolders(text: string): string[] {
  const out = new Set<string>();
  for (const e of slnxElements(text)) {
    const parts = e.path.split('/');
    parts.forEach((_, i) => out.add(parts.slice(0, i + 1).join('/')));
  }
  return [...out];
}

function slnxAdd(text: string, path: string): string {
  const eol = eolOf(text);
  const element = `  <Folder Name="/${escapeXml(path)}/" />${eol}`;
  const seen = uncommented(text);
  const empty = /<Solution\b([^>]*?)\s*\/>/.exec(seen);
  if (empty) return splice(text, [{ start: empty.index, end: empty.index + empty[0].length, with: `<Solution${empty[1]}>${eol}${element}</Solution>` }]);
  const at = seen.lastIndexOf('</Solution>');
  return text.slice(0, at) + element + text.slice(at);
}

function slnxRename(text: string, from: string, to: string): string {
  return splice(text, slnxElements(text).filter((e) => inside(e.path, from)).map((e) => ({
    start: e.start, end: e.end,
    with: text.slice(e.start, e.end).replace(/\bName\s*=\s*(?:"[^"]*"|'[^']*')/, () => `Name="/${escapeXml(to + e.path.slice(from.length))}/"`),
  })));
}

const projectKey = (path: string) => unescapeXml(path).replace(/\\/g, '/').toLowerCase();
const PROJECT_PATH = /<Project\b[^>]*?\bPath\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const DEPENDENCY = /[ \t]*<BuildDependency\b[^>]*?\bProject\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*?(?:\/>|(?<!\/)>[\s\S]*?<\/BuildDependency>)[ \t]*(?:\r?\n)?/g;

/** Removes the folders, and the build dependencies other projects had on the projects that leave with them. */
function slnxRemove(text: string, path: string): string {
  const gone = slnxElements(text).filter((e) => inside(e.path, path));
  const seen = uncommented(text);
  const removed = new Set(gone.flatMap((e) => [...seen.slice(e.start, e.end).matchAll(PROJECT_PATH)].map((m) => projectKey(m[1] ?? m[2]))));
  const dangling = [...seen.matchAll(DEPENDENCY)]
    .filter((m) => removed.has(projectKey(m[1] ?? m[2])) && !gone.some((e) => m.index! >= e.start && m.index! < e.end))
    .map((m) => ({ start: m.index!, end: m.index! + m[0].length }));
  return splice(text, [...gone, ...dangling].map((s) => ({ start: s.start, end: s.end, with: '' })));
}

// ---- .sln -----------------------------------------------------------------

interface Entry { id: string; name: string; isFolder: boolean; path: string }

function slnEntries(text: string): Entry[] {
  const raw = new Map<string, { name: string; isFolder: boolean }>();
  for (const m of text.matchAll(/^Project\("\{([^}]+)\}"\)\s*=\s*"([^"]*)",\s*"[^"]*",\s*"\{([^}]+)\}"/gm)) {
    raw.set(m[3].toUpperCase(), { name: m[2], isFolder: m[1].toUpperCase() === FOLDER_TYPE });
  }
  const parent = new Map<string, string>();
  const nested = /GlobalSection\(NestedProjects\)[^\n]*\n([\s\S]*?)EndGlobalSection/.exec(text);
  for (const m of nested?.[1].matchAll(/\{([^}]+)\}\s*=\s*\{([^}]+)\}/g) ?? []) parent.set(m[1].toUpperCase(), m[2].toUpperCase());
  return [...raw].map(([id, e]) => {
    const names: string[] = [];
    for (let at: string | undefined = id, i = 0; at && raw.has(at) && i < 50; at = parent.get(at), i++) names.unshift(raw.get(at)!.name);
    return { id, ...e, path: names.join('/') };
  });
}

const slnFolder = (text: string, path: string) => slnEntries(text).find((e) => e.isFolder && e.path === path);

function slnAdd(text: string, parent: string, name: string, newId: string): string {
  const eol = eolOf(text);
  const id = newId.toUpperCase();
  const block = `Project("{${FOLDER_TYPE}}") = "${name}", "${name}", "{${id}}"${eol}EndProject${eol}`;
  let out = /^Global[ \t]*\r?$/m.test(text) ? text.replace(/^Global[ \t]*\r?$/m, (g) => block + g) : text + block;
  if (!parent) return out;
  const line = `\t\t{${id}} = {${slnFolder(text, parent)!.id}}${eol}`;
  const section = /(GlobalSection\(NestedProjects\)[^\n]*\n[\s\S]*?)([ \t]*EndGlobalSection)/;
  if (section.test(out)) return out.replace(section, (_m, body, end) => body + line + end);
  return out.replace(/^EndGlobal[ \t]*\r?$/m, (end) => `\tGlobalSection(NestedProjects) = preSolution${eol}${line}\tEndGlobalSection${eol}${end}`);
}

function slnRename(text: string, path: string, name: string): string {
  const { id } = slnFolder(text, path)!;
  const line = new RegExp(`^(Project\\("\\{${FOLDER_TYPE}\\}"\\)\\s*=\\s*)"[^"]*",\\s*"[^"]*"(,\\s*"\\{${id}\\}")`, 'im');
  return text.replace(line, (_m, head, tail) => `${head}"${name}", "${name}"${tail}`);
}

/** Removes the folder, what is nested in it, and every line that mentions them. */
function slnRemove(text: string, path: string): string {
  let out = text;
  for (const e of slnEntries(text).filter((e) => inside(e.path, path))) {
    out = out.replace(new RegExp(`^Project\\([^\\n]*"\\{${e.id}\\}"[ \\t]*\\r?\\n(?:(?!EndProject[ \\t]*\\r?$)[^\\n]*\\n)*EndProject[ \\t]*\\r?\\n`, 'im'), '');
    // Its lines in ProjectConfigurationPlatforms, NestedProjects and other projects' dependencies.
    out = out.replace(new RegExp(`^[ \\t]*(?:\\{${e.id}\\}[. ]|\\{[^}]+\\}[ \\t]*=[ \\t]*\\{${e.id}\\})[^\\n]*\\n`, 'gim'), '');
  }
  return out;
}

// ---- both -----------------------------------------------------------------

const isXml = (file: string) => /\.slnx$/i.test(file);
export const folderPaths = (file: string, text: string) =>
  (isXml(file) ? slnxFolders(text) : slnEntries(text).filter((e) => e.isFolder).map((e) => e.path));

/** Folder names are unique among their siblings, whatever their case. */
function requireFree(file: string, text: string, path: string, except = '') {
  if (folderPaths(file, text).some((p) => p !== except && p.toLowerCase() === path.toLowerCase())) throw new FolderError('exists');
}
function requireFolder(file: string, text: string, path: string) {
  if (!folderPaths(file, text).includes(path)) throw new FolderError('missing');
}

export function addFolder(file: string, text: string, parent: string, name: string, newId: string): string {
  if (parent) requireFolder(file, text, parent);
  const path = joined(parent, name);
  requireFree(file, text, path);
  return isXml(file) ? slnxAdd(text, path) : slnAdd(text, parent, name, newId);
}

export function renameFolder(file: string, text: string, path: string, name: string): string {
  requireFolder(file, text, path);
  const to = joined(parentOf(path), name);
  requireFree(file, text, to, path);
  return isXml(file) ? slnxRename(text, path, to) : slnRename(text, path, name);
}

export function removeFolder(file: string, text: string, path: string): string {
  requireFolder(file, text, path);
  return isXml(file) ? slnxRemove(text, path) : slnRemove(text, path);
}
