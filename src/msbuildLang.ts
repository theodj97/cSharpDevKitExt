// Completion and hover for MSBuild project files.
import * as vscode from 'vscode';
import * as path from 'node:path';
import { searchPackages, packageVersions } from './commands/nuget';
import { elements } from './msbuildDocs';
import { completionContext } from './msbuildContext';
import { t } from './ui';

const enabled = () => vscode.workspace.getConfiguration('dotnet').get('msbuild.languageService.enabled', true);

export function registerMsbuildLanguage(context: vscode.ExtensionContext) {
  const selector: vscode.DocumentSelector = [{ language: 'msbuild', scheme: 'file' }, { language: 'xml', scheme: 'file', pattern: '**/*.{csproj,props,targets}' }];
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(selector, {
      async provideCompletionItems(doc, position, token) {
        if (!enabled()) return;
        const before = doc.getText(new vscode.Range(new vscode.Position(0, 0), position));
        const after = doc.lineAt(position).text.slice(position.character);
        const c = completionContext(before, after);
        if (!c) return;
        const range = new vscode.Range(position.translate(0, -c.typed.length), position);
        const cwd = path.dirname(doc.uri.fsPath);
        try {
          if (c.kind === 'packageName') {
            if (c.typed.length < 2) return new vscode.CompletionList([], true);
            const found = await searchPackages(c.typed, cwd, token, 20);
            return new vscode.CompletionList(found.map((p, i) => {
              const item = new vscode.CompletionItem(p.id, vscode.CompletionItemKind.Module);
              item.range = range; item.detail = p.version; item.sortText = String(i).padStart(3, '0');
              return item;
            }), true);
          }
          if (c.kind === 'packageVersion') {
            return (await packageVersions(c.package!, cwd, token)).map((v, i) => {
              const item = new vscode.CompletionItem(v, vscode.CompletionItemKind.Constant);
              item.range = range; item.sortText = String(i).padStart(5, '0');
              return item;
            });
          }
        } catch { return; /* offline: no package suggestions */ }
        return Object.entries(elements).filter(([, e]) => e.parents.includes(c.parent)).map(([name, e]) => {
          const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Property);
          item.range = range;
          item.documentation = t(e.doc);
          item.insertText = new vscode.SnippetString(e.snippet ?? (e.parents.includes('ItemGroup') ? `${name} Include="$1" />` : `${name}>$0</${name}>`));
          return item;
        });
      },
    }, '<', '"', '.', '>'),
    vscode.languages.registerHoverProvider(selector, {
      provideHover(doc, position) {
        if (!enabled()) return;
        const range = doc.getWordRangeAtPosition(position, /[A-Za-z_]\w*/);
        if (!range) return;
        const name = doc.getText(range);
        const lead = doc.lineAt(position).text.slice(0, range.start.character);
        const e = Object.hasOwn(elements, name) && /<\/?$/.test(lead) ? elements[name] : undefined;
        if (e) return new vscode.Hover(new vscode.MarkdownString(`**${name}**\n\n${t(e.doc)}`), range);
      },
    }),
  );
}
