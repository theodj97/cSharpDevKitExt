// Finds test methods in C# source without building. Pure; unit tested.
export interface SourceTest {
  namespace: string; classes: string[]; method: string; line: number; theory: boolean;
  /** Line that declares the class. */
  classLine?: number;
  /** An NUnit fixture with arguments: its tests are "Fx(1).Test", which an exact filter cannot name. */
  fixtureArgs?: boolean;
}

// Projects often derive their own attributes ("LinuxFact", "StaTheory"), so those two endings count.
const TEST = /^(\w*Fact|\w*Theory|Test|TestCase|TestCaseSource|\w*TestMethod)(Attribute)?$/;
const THEORY = /^(\w*Theory|TestCase|TestCaseSource|DataTestMethod|DataRow|DynamicData|SkippableTheory)(Attribute)?$/;

/** Blanks comments and string contents, keeping every line break so positions stay right. */
export function strip(src: string): string {
  return src.replace(
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|\$*("""+)[\s\S]*?\1|(?:\$@|@\$|@)"(?:""|[^"])*"|\$?"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])+'/g,
    (m) => m.replace(/[^\n]/g, m.startsWith('/') ? ' ' : '_'));
}

export function discoverTests(source: string): SourceTest[] {
  // "Name<T>(" declares a generic method: drop the type parameters so the name sits next to "(".
  const code = strip(source).replace(/\b([A-Za-z_]\w*)\s*<(?:[^<>;(){}\n]|<[^<>;(){}\n]*>)*>(?=\s*\()/g, '$1');
  const tokens = code.matchAll(/\[|\]|\{|\}|;|\(|\)|=>|=|\b(?:namespace|class|record|struct)\b|[A-Za-z_@][\w]*(?:\s*\.\s*[A-Za-z_@]\w*)*|\S/g);
  const out: SourceTest[] = [];
  let line = 0, last = 0;
  const lineAt = (i: number) => { for (; last < i; last++) if (code[last] === '\n') line++; return line; };
  let fileNamespace = '';
  const scopes: { kind: 'namespace' | 'class' | 'other'; name: string; abstract?: boolean; line?: number; fixtureArgs?: boolean }[] = [];
  let pending: { kind: 'namespace' | 'class'; name: string; abstract?: boolean; line?: number; fixtureArgs?: boolean } | undefined;
  let fixtureArgs = false;
  let abstract = false;
  let expectName: 'namespace' | 'class' | undefined;
  let brackets = 0, parens = 0, attributes: string[] = [], previous = '';
  let candidate: { name: string; line: number } | undefined;

  for (const m of tokens) {
    const t = m[0];
    if (brackets) {
      if (t === '(' && /^TestFixture(Source)?(Attribute)?$/.test(previous)) fixtureArgs = true;
      if (t === '(') parens++;
      else if (t === ')') parens--;
      else if (t === '[') brackets++;
      else if (t === ']') brackets--;
      else if (!parens && brackets === 1 && /^[A-Za-z_]/.test(t) && (previous === '[' || previous === ',' || previous === ':')) attributes.push(t.split('.').pop()!.trim());
      previous = t;
      continue;
    }
    if (expectName) {
      // "record class X" and "record struct X" name themselves on the next token.
      if (t !== 'class' && t !== 'struct') {
        pending = { kind: expectName, name: t.replace(/\s+/g, ''), abstract, line: lineAt(m.index!), fixtureArgs };
        abstract = false; fixtureArgs = false;
        expectName = undefined;
      }
    } else if (t === 'namespace') expectName = 'namespace';
    else if (t === 'abstract') abstract = true;
    else if (t === 'class' || t === 'record' || t === 'struct') { if (previous !== ':' && previous !== ',') expectName = 'class'; }
    else if (t === '[' && /^$|^[\[\]{};]$/.test(previous) ) { brackets = 1; parens = 0; }
    else if (t === '(') {
      // The identifier right before the first "(" after test attributes is the method name.
      // An abstract class runs nothing itself; its tests appear under the classes that inherit them.
      const owner = [...scopes].reverse().find((s) => s.kind === 'class');
      const base = owner?.abstract;
      if (!parens && !base && attributes.some((a) => TEST.test(a)) && /^[A-Za-z_@]\w*$/.test(previous) && !candidate) {
        candidate = { name: previous.replace('@', ''), line: lineAt(m.index!) };
        out.push({
          namespace: [fileNamespace, ...scopes.filter((s) => s.kind === 'namespace').map((s) => s.name)].filter(Boolean).join('.'),
          classes: scopes.filter((s) => s.kind === 'class').map((s) => s.name),
          method: candidate.name, line: candidate.line, theory: attributes.some((a) => THEORY.test(a)),
          classLine: owner?.line, ...(owner?.fixtureArgs ? { fixtureArgs: true } : {}),
        });
        attributes = [];
      }
      parens++;
    } else if (t === ')') parens--;
    else if (t === '{') { abstract = false; scopes.push(pending ?? { kind: 'other', name: '' }); pending = undefined; attributes = []; candidate = undefined; }
    else if (t === '}') { scopes.pop(); attributes = []; candidate = undefined; }
    else if (t === ';') {
      if (pending?.kind === 'namespace') fileNamespace = pending.name;
      pending = undefined; attributes = []; candidate = undefined; abstract = false;
    } else if (t === '=>') { candidate = undefined; attributes = []; }
    previous = t;
  }
  return out.filter((t) => t.classes.length);
}

export const classFqn = (t: { namespace: string; classes: string[] }) => (t.namespace ? t.namespace + '.' : '') + t.classes.join('+');
