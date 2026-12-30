// Pure text helpers, unit tested.
import { m } from './l10nKeys';
export interface Template { name: string; shortName: string; tags: string }

/** Parses the table of `dotnet new list`; column widths come from the dashes line. */
export function parseTemplates(output: string): Template[] {
  const lines = output.split(/\r?\n/);
  const dashes = lines.findIndex((l) => /^-{3,}\s{2,}-{3,}/.test(l));
  if (dashes < 0) return [];
  const starts = [...lines[dashes].matchAll(/-+/g)].map((m) => m.index!);
  const cell = (l: string, i: number) => l.slice(starts[i], starts[i + 1]).trim();
  const out: Template[] = [];
  for (const l of lines.slice(dashes + 1)) {
    if (!l.trim()) continue;
    const name = cell(l, 0), shortName = cell(l, 1).split(',')[0];
    if (name && shortName) out.push({ name, shortName, tags: starts.length > 3 ? cell(l, starts.length - 1) : '' });
  }
  return out;
}

export function validName(v: string): string | undefined {
  if (!v.trim()) return m('Type a name');
  if (/[<>:"/\\|?*\x00-\x1f\x7f-\x9f]/.test(v)) return m('A name cannot contain < > : " / \\ | ? *');
  // Windows devices: `dotnet` refuses them as solution folders, and no file or folder can carry them there.
  if (/^(con|prn|aux|nul|clock\$|com\d|lpt\d)(\..*)?$/i.test(v.trim())) return m('That name is reserved by the system');
  if (v.length > 200) return m('That name is too long');
  if (/^[.\-]|[. ]$/.test(v)) return m('A name cannot start with "." or "-", or end with "." or a space');
  return undefined;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Adds an ItemGroup before </Project>, leaving the rest of the file as it was. */
export function insertItem(xml: string, type: string, include: string, link: string): string {
  const at = xml.lastIndexOf('</Project>');
  if (at < 0) throw new Error('The project file has no </Project> tag');
  const eol = xml.includes('\r\n') ? '\r\n' : '\n';
  const block = ['  <ItemGroup>', `    <${type} Include="${esc(include)}" Link="${esc(link)}" />`, '  </ItemGroup>', ''].join(eol);
  return xml.slice(0, at) + block + xml.slice(at);
}
