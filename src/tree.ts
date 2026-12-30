import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Workspace } from './state';
import { ProjectModel } from './project';

export type NodeKind = 'Solution' | 'SolutionFolder' | 'Project' | 'Folder' | 'File' | 'Dependencies'
  | 'PackageDependenciesFolder' | 'PackageDependency' | 'ProjectDependenciesFolder' | 'ProjectDependency'
  | 'FrameworkDependenciesFolder' | 'FrameworkDependency' | 'Message';

export class Node extends vscode.TreeItem {
  parent?: Node;
  /** Project file this node belongs to. */
  project?: string;
  /** File or folder on disk, solution folder path, or package name. */
  value = '';
  build?: () => Promise<Node[]>;

  constructor(readonly kind: NodeKind, label: string, state = vscode.TreeItemCollapsibleState.None) {
    super(label, state);
    this.contextValue = kind;
  }
}

const C = vscode.TreeItemCollapsibleState.Collapsed;
const E = vscode.TreeItemCollapsibleState.Expanded;
/** An icon of the extension's own set, one drawing per theme kind. */
const icon = (ws: Workspace, name: string) => ({
  light: vscode.Uri.joinPath(ws.context.extensionUri, 'media', 'icons', 'light', `${name}.svg`),
  dark: vscode.Uri.joinPath(ws.context.extensionUri, 'media', 'icons', 'dark', `${name}.svg`),
});
const projectIcon = (file: string) => (/\.fsproj$/i.test(file) ? 'project-fs' : /\.vbproj$/i.test(file) ? 'project-vb' : 'project-cs');

const byKindThenName = (a: Node, b: Node) => {
  const rank = (n: Node) => (n.kind === 'Dependencies' ? 0 : n.kind === 'SolutionFolder' || n.kind === 'Folder' ? 1 : 2);
  return rank(a) - rank(b) || String(a.label).localeCompare(String(b.label));
};

export class SolutionTree implements vscode.TreeDataProvider<Node> {
  private changed = new vscode.EventEmitter<Node | undefined>();
  readonly onDidChangeTreeData = this.changed.event;
  private children = new Map<Node, Node[]>();
  private roots: Node[] | undefined;
  private generation = 0;
  vulnerable = new Map<string, Set<string>>();

  constructor(private ws: Workspace) {
    ws.onDidChange(() => this.refresh());
  }

  refresh() {
    this.generation++;
    this.children.clear();
    this.roots = undefined;
    this.changed.fire(undefined);
  }

  getTreeItem(n: Node) { return n; }
  getParent(n: Node) { return n.parent; }

  async getChildren(n?: Node): Promise<Node[]> {
    await this.ws.initialize();
    if (!n) return (this.roots ??= this.root());
    let list = this.children.get(n);
    if (!list && n.build) {
      const g = this.generation;
      list = await n.build();
      for (const c of list) c.parent = n;
      if (g === this.generation) this.children.set(n, list);
    }
    return list ?? [];
  }

  private id(n: Node, key: string) { n.id = `${this.ws.solution?.file}:${key}`; return n; }

  private root(): Node[] {
    const s = this.ws.solution;
    if (!s) return [];
    const label = s.file ? path.basename(s.file).replace(/\.(sln|slnx|slnf)$/i, '') : vscode.l10n.t('Workspace');
    const root = this.id(new Node('Solution', label, E), 'root');
    root.value = s.file;
    root.description = s.file ? vscode.l10n.t('{0} projects · {1}', s.projects.length, this.ws.configuration) : vscode.l10n.t('no solution file · {0}', this.ws.configuration);
    root.tooltip = s.file || vscode.l10n.t('Every project in this folder. Use "Create a Solution File" to save it.');
    root.iconPath = icon(this.ws, 'solution');
    root.build = async () => this.solutionLevel('');
    return [root];
  }

  private solutionLevel(folder: string): Node[] {
    const s = this.ws.solution!;
    const out: Node[] = [];
    for (const f of s.folders) {
      if (path.posix.dirname('/' + f).slice(1) !== folder) continue;
      const n = this.id(new Node('SolutionFolder', path.posix.basename(f), E), 'sf:' + f);
      n.value = f;
      n.iconPath = icon(this.ws, 'solution-folder');
      n.build = async () => this.solutionLevel(f);
      out.push(n);
    }
    for (const p of s.projects.filter((p) => p.folder === folder)) out.push(this.projectNode(p.path));
    for (const f of s.files.filter((f) => f.folder === folder)) {
      const n = this.id(new Node('File', path.basename(f.path)), 'sfile:' + f.path);
      n.value = f.path;
      n.resourceUri = vscode.Uri.file(f.path);
      n.iconPath = vscode.ThemeIcon.File;
      n.command = { command: 'vscode.open', title: '', arguments: [n.resourceUri] };
      out.push(n);
    }
    return out.sort(byKindThenName);
  }

  private projectNode(file: string): Node {
    const n = this.id(new Node('Project', path.basename(file).replace(/\.\w+proj$/i, ''), C), 'p:' + file);
    n.project = file;
    n.value = file;
    if (file === this.ws.startupProject) n.description = vscode.l10n.t('startup');
    n.resourceUri = vscode.Uri.file(file);
    n.iconPath = icon(this.ws, fs.existsSync(file) ? projectIcon(file) : 'project-missing');
    n.command = { command: 'vscode.open', title: '', arguments: [vscode.Uri.file(file)] };
    let failed = false;
    // The load error is only known once the project is read; then redraw the row with its icon and the reason.
    const mark = (m: ProjectModel) => {
      if (!!m.error === failed) return;
      failed = !!m.error;
      n.iconPath = icon(this.ws, failed ? 'project-error' : projectIcon(file));
      n.tooltip = m.error;
      setTimeout(() => this.changed.fire(n), 0);
    };
    if (fs.existsSync(file)) void this.ws.project(file).then(mark, () => {});
    n.build = async () => {
      const m = await this.ws.project(file);
      mark(m);
      return this.projectChildren(m);
    };
    return n;
  }

  private projectChildren(m: ProjectModel): Node[] {
    if (m.error) {
      const msg = this.id(new Node('Message', vscode.l10n.t('This project failed to load')), 'err:' + m.file);
      // MSBuild puts the file path first; the reason is what has to be visible.
      msg.description = m.error.replace(/^.*?\berror\s+[A-Z]*\d*\s*:\s*/, '');
      msg.tooltip = m.error;
      msg.iconPath = new vscode.ThemeIcon('error');
      msg.command = { command: 'sharpbench.checkHealth', title: '' };
      msg.project = m.file;
      return [msg];
    }
    const deps = this.id(new Node('Dependencies', vscode.l10n.t('Dependencies'), C), 'd:' + m.file);
    deps.project = m.file;
    deps.iconPath = icon(this.ws, this.vulnerable.get(m.file)?.size ? 'dependencies-warning' : 'dependencies');
    deps.build = async () => this.dependencyGroups(m);

    // Turn the flat item list into folders, keeping linked files at their link path.
    interface Dir { dirs: Map<string, Dir>; files: { name: string; full: string }[] }
    const top: Dir = { dirs: new Map(), files: [] };
    const dirAt = (parts: string[]) => parts.reduce((d, part) => d.dirs.get(part) ?? d.dirs.set(part, { dirs: new Map(), files: [] }).get(part)!, top);
    for (const f of m.files) {
      const parts = (f.link ?? path.relative(m.dir, f.path)).split(/[\\/]/);
      const name = parts.pop()!;
      dirAt(parts).files.push({ name, full: f.path });
    }
    for (const empty of emptyDirs(m.dir)) dirAt(empty.split(path.sep));
    const linked = new Set(m.files.filter((f) => f.link).map((f) => f.path));

    const toNodes = (d: Dir, rel: string): Node[] => {
      const out: Node[] = [];
      for (const [name, sub] of d.dirs) {
        const key = rel ? `${rel}/${name}` : name;
        const n = this.id(new Node('Folder', name, C), `dir:${m.file}:${key}`);
        n.project = m.file;
        n.value = path.join(m.dir, key);
        n.iconPath = vscode.ThemeIcon.Folder;
        n.build = async () => toNodes(sub, key);
        out.push(n);
      }
      const names = new Set(d.files.map((f) => f.name));
      const nestedUnder = (name: string): string | undefined => {
        const candidates = [
          name.replace(/\.(razor|cshtml|xaml|axaml)\.(cs|css|js)$/i, '.$1'),
          name.replace(/\.Designer\.cs$/i, '.resx'),
          name.replace(/\.Designer\.cs$/i, '.settings'),
          name.replace(/^appsettings\..+\.json$/i, 'appsettings.json'),
        ];
        return candidates.find((c) => c !== name && names.has(c));
      };
      const file = (f: { name: string; full: string }): Node => {
        const n = this.id(new Node('File', f.name), `f:${m.file}:${f.full}`);
        n.project = m.file;
        n.value = f.full;
        n.resourceUri = vscode.Uri.file(f.full);
        n.iconPath = vscode.ThemeIcon.File;
        if (linked.has(f.full)) n.description = vscode.l10n.t('linked');
        n.command = { command: 'vscode.open', title: '', arguments: [n.resourceUri] };
        const nested = d.files.filter((x) => nestedUnder(x.name) === f.name);
        if (nested.length) {
          n.collapsibleState = C;
          n.build = async () => nested.map(file);
        }
        return n;
      };
      out.push(...d.files.filter((f) => !nestedUnder(f.name)).map(file));
      return out.sort(byKindThenName);
    };
    return [deps, ...toNodes(top, '')];
  }

  private dependencyGroups(m: ProjectModel): Node[] {
    const group = (kind: NodeKind, label: string, image: string, leaves: () => Node[]) => {
      const n = this.id(new Node(kind, label, C), `${kind}:${m.file}`);
      n.project = m.file;
      n.iconPath = icon(this.ws, image);
      n.build = async () => leaves();
      return n;
    };
    const leaf = (kind: NodeKind, label: string, value: string, image: string, description = '') => {
      const n = this.id(new Node(kind, label), `${kind}:${m.file}:${value}`);
      n.project = m.file;
      n.value = value;
      n.description = description;
      n.iconPath = icon(this.ws, image);
      return n;
    };
    const vulnerable = this.vulnerable.get(m.file);
    const packages = group('PackageDependenciesFolder', vscode.l10n.t('Packages'), vulnerable?.size ? 'package-warning' : 'package', () =>
      m.packages.map((p) => {
        const n = leaf('PackageDependency', p.name, p.name, 'package', p.version);
        if (vulnerable?.has(p.name.toLowerCase())) {
          n.iconPath = icon(this.ws, 'package-warning');
          n.tooltip = vscode.l10n.t('This package version has a known vulnerability. Update it.');
        }
        return n;
      }));
    const out = [packages];
    if (m.projectRefs.length) out.push(group('ProjectDependenciesFolder', vscode.l10n.t('Projects'), 'project-reference', () =>
      m.projectRefs.map((r) => leaf('ProjectDependency', path.basename(r).replace(/\.\w+proj$/i, ''), r, 'project-reference'))));
    out.push(group('FrameworkDependenciesFolder', vscode.l10n.t('Frameworks'), 'framework', () =>
      m.frameworks.map((f) => leaf('FrameworkDependency', f, f, 'framework', m.targetFrameworks.join(', ')))));
    return out;
  }

  /** Walks down to the node for a file or project, loading what is needed. */
  async find(file: string): Promise<Node | undefined> {
    const project = this.ws.projectOf(file);
    const walk = async (nodes: Node[], depth: number): Promise<Node | undefined> => {
      for (const n of nodes) {
        if (n.value === file && (n.kind === 'Project' || n.kind === 'File' || n.kind === 'Folder' || n.kind === 'Solution')) return n;
        const onTheWay = n.kind === 'Solution' || n.kind === 'SolutionFolder'
          || (n.kind === 'Project' && n.project === project)
          || (n.kind === 'Folder' && !path.relative(n.value, file).startsWith('..'))
          || (n.kind === 'File' && !!n.build);
        if (onTheWay && depth < 20) {
          const hit = await walk(await this.getChildren(n), depth + 1);
          if (hit) return hit;
        }
      }
      return undefined;
    };
    return walk(await this.getChildren(), 0);
  }
}

function emptyDirs(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, depth: number) => {
    let entries: fs.Dirent[] = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    if (!entries.length && dir !== root) out.push(path.relative(root, dir));
    for (const e of entries) if (e.isDirectory() && depth < 8 && !/^(bin|obj|node_modules|\..*)$/i.test(e.name)) walk(path.join(dir, e.name), depth + 1);
  };
  walk(root, 0);
  return out;
}
