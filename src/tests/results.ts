// Reads TRX results and Cobertura coverage, and builds test filters. Pure; unit tested.
import { XMLParser } from 'fast-xml-parser';

export type Outcome = 'passed' | 'failed' | 'skipped';
export interface TrxResult { fqn: string; name: string; outcome: Outcome; duration: number; message: string; stack: string; output: string }

const parser = (arrays: string[]) => new XMLParser({
  ignoreAttributes: false, attributeNamePrefix: '', parseTagValue: false, trimValues: false,
  processEntities: { enabled: true, maxTotalExpansions: 1e7, maxExpandedLength: 1e8 } as any, htmlEntities: true,
  isArray: (n) => arrays.includes(n),
});
const list = (x: any): any[] => (Array.isArray(x) ? x : x ? [x] : []);
const text = (x: any) => String(x?.['#text'] ?? x ?? '').trim();

export function parseTrx(xml: string): TrxResult[] {
  const run = parser(['UnitTest', 'UnitTestResult']).parse(xml).TestRun;
  if (!run) throw new Error('Not a TRX file');
  const definitions = new Map<string, any>(list(run.TestDefinitions?.UnitTest).map((u) => [u.id, u.TestMethod]));
  return list(run.Results?.UnitTestResult).map((r) => {
    const method = definitions.get(r.testId);
    const name = String(r.testName);
    // xunit repeats the class in the method name and adds theory arguments; keep only the method.
    const bare = String(method?.name ?? name).split('(')[0].split('.').pop()!;
    // NUnit writes parameterised and generic fixtures as "Fx(1,2)" and "Fx<Int32>"; the source says "Fx".
    const cls = String(method?.className ?? '').replace(/\(.*\)|<.*>/g, '').split(',')[0];
    const [h, m, s] = String(r.duration ?? '0:0:0').split(':').map(Number);
    return {
      fqn: cls ? `${cls}.${bare}` : bare,
      name,
      outcome: r.outcome === 'Passed' ? 'passed' : r.outcome === 'Failed' || r.outcome === 'Error' || r.outcome === 'Timeout' ? 'failed' : 'skipped',
      duration: (h * 3600 + m * 60 + s) * 1000,
      message: text(r.Output?.ErrorInfo?.Message),
      stack: text(r.Output?.ErrorInfo?.StackTrace),
      output: text(r.Output?.StdOut),
    };
  });
}

/** First "in file:line N" frame of a stack trace. */
export function failureLocation(stack: string): { file: string; line: number } | undefined {
  const m = /\sin (.+?):line (\d+)/.exec(stack);
  return m ? { file: m[1], line: Number(m[2]) } : undefined;
}

const escapeFilter = (s: string) => s.replace(/[\\()&|=!~]/g, '\\$&');

/**
 * `dotnet test --filter` for classes and methods. A method's name also matches its theory cases.
 * No `~Method\(` form: the NUnit adapter dies with "Insufficient memory" on it.
 */
export function testFilter(classes: string[], methods: string[], loose: string[] = []): string {
  return [
    ...classes.map((c) => `FullyQualifiedName~${escapeFilter(c)}.`),
    ...methods.map((m) => `FullyQualifiedName=${escapeFilter(m)}`),
    // Classes whose names carry arguments: match by the start of the name and report only what was asked.
    ...new Set(loose.map((c) => `FullyQualifiedName~${escapeFilter(c)}`)),
  ].join('|');
}

export interface FileLines { file: string; lines: Map<number, number> }

export function parseCobertura(xml: string): FileLines[] {
  const cov = parser(['source', 'package', 'class', 'line', 'method']).parse(xml).coverage;
  if (!cov) throw new Error('Not a Cobertura report');
  const sources = list(cov.sources?.source).map(text).filter(Boolean);
  const files = new Map<string, Map<number, number>>();
  for (const p of list(cov.packages?.package)) {
    for (const c of list(p.classes?.class)) {
      let file = String(c.filename);
      if (!/^([a-zA-Z]:)?[\\/]/.test(file) && sources[0]) file = sources[0].replace(/[\\/]?$/, '/') + file;
      const lines = files.get(file) ?? files.set(file, new Map()).get(file)!;
      for (const l of list(c.lines?.line)) {
        const n = Number(l.number);
        lines.set(n, Math.max(lines.get(n) ?? 0, Number(l.hits)));
      }
    }
  }
  return [...files].map(([file, lines]) => ({ file, lines }));
}
