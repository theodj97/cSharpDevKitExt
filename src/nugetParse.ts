// JSON output of the dotnet CLI, unit tested.
export interface FoundPackage { id: string; version: string; downloads?: number; source: string }

const json = (s: string) => JSON.parse(s.slice(s.indexOf('{')));

export function parsePackageSearch(output: string): FoundPackage[] {
  const out: FoundPackage[] = [];
  const data = json(output);
  for (const source of data.searchResult ?? []) {
    for (const p of source.packages ?? []) {
      out.push({ id: p.id, version: p.latestVersion ?? p.version, downloads: p.totalDownloads, source: source.sourceName });
    }
  }
  // "dotnet package search" exits 0 when a source is unreachable and says so only in here.
  const errors = [data, ...(data.searchResult ?? [])].flatMap((s) => s.problems ?? []).filter((p) => p.problemType === 'Error');
  if (!out.length && errors.length) throw new Error(errors[0].text);
  return out;
}

export function parseVulnerable(output: string): Set<string> {
  const out = new Set<string>();
  for (const project of json(output).projects ?? []) {
    for (const f of project.frameworks ?? []) {
      for (const p of [...(f.topLevelPackages ?? []), ...(f.transitivePackages ?? [])]) {
        if (p.vulnerabilities?.length) out.add(String(p.id).toLowerCase());
      }
    }
  }
  return out;
}

export function compareVersions(a: string, b: string): number {
  const split = (v: string) => { const [core, ...pre] = v.split('+')[0].split('-'); return { n: core.split('.').map(Number), pre: pre.join('-') }; };
  const x = split(a), y = split(b);
  for (let i = 0; i < 4; i++) if ((x.n[i] ?? 0) !== (y.n[i] ?? 0)) return (x.n[i] ?? 0) - (y.n[i] ?? 0);
  if (!x.pre || !y.pre) return x.pre ? -1 : y.pre ? 1 : 0;
  return x.pre.localeCompare(y.pre, 'en', { numeric: true });
}
