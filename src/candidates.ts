export const OPEN = 'muhammad-sammy.csharp';
export const MICROSOFT = 'ms-dotnettools.csharp';

/** Microsoft's C# extension first in Microsoft's builds, the open one first everywhere else. */
export function candidates(appName: string): string[] {
  return /^Visual Studio Code/i.test(appName) ? [MICROSOFT, OPEN] : [OPEN, MICROSOFT];
}
