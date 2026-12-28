// Where the cursor is inside a project file. Pure; unit tested.
export interface Context { kind: 'element' | 'packageName' | 'packageVersion'; typed: string; parent: string; package?: string }

export function completionContext(before: string, after: string): Context | undefined {
  const clean = before.replace(/<!--[\s\S]*?-->/g, '');
  const tag = /<(PackageReference|PackageVersion|GlobalPackageReference)\b([^<>]*?)\b(Include|Update|Version|VersionOverride)="([^"<>]*)$/.exec(clean);
  if (tag) {
    const [, , head, attribute, typed] = tag;
    if (attribute === 'Include' || attribute === 'Update') return { kind: 'packageName', typed, parent: 'ItemGroup' };
    const name = /\b(?:Include|Update)="([^"]+)"/.exec(head + after)?.[1];
    return name ? { kind: 'packageVersion', typed, parent: 'ItemGroup', package: name } : undefined;
  }
  const element = /<([A-Za-z_]\w*)?$/.exec(clean);
  if (!element) return undefined;
  const open: string[] = [];
  for (const m of clean.slice(0, element.index).matchAll(/<(\/?)([A-Za-z_][\w.]*)[^<>]*?(\/?)>/g)) {
    if (m[1]) open.pop();
    else if (!m[3]) open.push(m[2]);
  }
  return { kind: 'element', typed: element[1] ?? '', parent: open[open.length - 1] ?? '' };
}
