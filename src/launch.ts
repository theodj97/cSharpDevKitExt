// launchSettings.json and command line parsing, unit tested.
export interface LaunchProfile {
  name: string;
  commandName: string;
  args: string[];
  env: Record<string, string>;
  url?: string;
  workingDirectory?: string;
  executablePath?: string;
  launchBrowser: boolean;
  launchUrl?: string;
}

export function splitArgs(s: string): string[] {
  const out: string[] = [];
  let cur = '', quoted = false, has = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && s[i + 1] === '"') { cur += '"'; i++; has = true; }
    else if (c === '"') { quoted = !quoted; has = true; }
    else if (/\s/.test(c) && !quoted) { if (has) out.push(cur); cur = ''; has = false; }
    else { cur += c; has = true; }
  }
  if (has) out.push(cur);
  return out;
}

/** JSON with comments and trailing commas, as launchSettings.json allows. */
export function parseJsonc(text: string): any {
  const clean = text.replace(/^\uFEFF/, '')
    .replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_m, s) => s ?? '')
    .replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_m, s) => s ?? '');
  return JSON.parse(clean);
}

export function parseLaunchSettings(text: string): LaunchProfile[] {
  const profiles = parseJsonc(text).profiles ?? {};
  return Object.entries<any>(profiles)
    .filter(([, p]) => p.commandName === 'Project' || p.commandName === 'Executable')
    .map(([name, p]) => {
      const env: Record<string, string> = { ...(p.environmentVariables ?? {}) };
      if (p.applicationUrl) env.ASPNETCORE_URLS ??= p.applicationUrl;
      return {
        name, commandName: p.commandName, args: splitArgs(p.commandLineArgs ?? ''), env,
        url: p.applicationUrl?.split(';')[0], workingDirectory: p.workingDirectory, executablePath: p.executablePath,
        launchBrowser: !!p.launchBrowser, launchUrl: p.launchUrl,
      };
    });
}
