# Sharp Bench

**English** · [Español](README.es.md)

Solution Explorer, Test Explorer, NuGet and C# project management for **VSCodium**, with the C# Dev Kit features that can be reproduced with open tools.

It is an independent implementation. It contains no Microsoft code, icons or binaries. The language service (Roslyn) and the debugger (netcoredbg) come from the open extension [`muhammad-sammy.csharp`](https://open-vsx.org/extension/muhammad-sammy/csharp), installed automatically as a dependency.

![Solution tree](docs/arbol.png)

## Install

You need:

- VSCodium 1.106 or later.
- The .NET SDK 8 or later (`dotnet --version` must answer).
- To build the package: Node.js 22 or later.

Build the package from this folder:

```bash
npm ci
```

```bash
npm run package
```

Install it:

```bash
codium --install-extension dist/sharp-bench-0.1.0.vsix
```

If you use VSCodium on Windows against WSL (Open Remote - WSL), install it **in WSL**: open the remote folder, go to Extensions, menu "…", "Install from VSIX…" and pick the file.

Do not use it in the same window as C# Dev Kit.

## First use

1. Open a folder with a solution (`.sln`, `.slnx`, `.slnf`) or with `.csproj` projects. Accept workspace trust.
2. The **Solution Explorer** view appears in the Explorer, at the bottom. It unfolds by itself the first time. With several solutions one is opened and you can switch from the "…" menu.
3. NuGet packages are restored automatically the first time.
4. Press **F5** with a C# file open, choose ".NET 5+ and .NET Core" and the startup project. No `launch.json` is needed.
5. The **Testing** view lists xUnit, NUnit and MSTest tests. In an NUnit fixture with arguments, running one test runs the whole fixture, and any class whose name starts the same way. Each test also has **Run Test | Debug Test** above it in the code (setting `sharpbench.testCodeLens`). The C# extension's own links are turned off because they fail with its Roslyn server.

## What it does

| Area | Features |
|---|---|
| Solution | Tree with solution folders, projects, nested files and dependencies. Create, open and switch solution; mode without a solution. |
| Projects | New project and file from `dotnet new` templates, add and remove projects, references and linked files. Removing never deletes files. |
| Build | Build, rebuild, clean, restore, publish, cancel, configuration, `dotnet` tasks, errors in Problems. |
| Run and debug | Startup project, `launchSettings.json` profiles, target framework, start with and without the debugger, step into new instance, Hot Reload with `dotnet watch`. |
| Tests | Discovery from source, run, debug, messages with file and line, coverage (`coverlet.collector`). |
| NuGet | Search your sources, install, update, remove, mark vulnerable packages, prereleases. |
| Other | User secrets, health check, collect logs, design-time build, completion in `.csproj`, schemas for `appsettings.json` and `launchSettings.json`. |

Interface texts in English and Spanish.

## What it does not do, or does differently

The full list, command by command, is in [docs/parity.md](docs/parity.md). The main points:

- **No Visual Studio or Copilot**: no accounts, licences or AI features.
- **Hot Reload only without the debugger** (`dotnet watch`, in the project's Debug menu). netcoredbg cannot do it while debugging; if you ask while debugging, it offers to stop first.
- **A different debugger** (netcoredbg, not `vsdbg`): no Edit and Continue, and some complex expressions are not evaluated.
- **No BuildX**: builds use `dotnet build`.
- Publish publishes **one application project** (it asks which), not the whole solution.
- The cases of a `[Theory]`/`[TestCase]` test show as **one test**; it fails if any case fails.
- Tests that the source does not show (inherited or generated) appear in the view after you run them.
- Projects that use only Microsoft.Testing.Platform (no VSTest) may not run from the Testing view.
- .NET Framework 4.x, and debugging on Windows and macOS, **have not been tested**. It was tested on Linux (the VSCodium server for WSL is Linux too). The Spanish interface was not checked on screen.

## When something fails

- Run **C#: Check Health** from the command palette. It says what is missing.
- Read the **Sharp Bench** output (Output panel).
- **.NET: Collect Sharp Bench logs** saves everything to a file. Read it before sharing: it contains paths from your machine.

## Development

```bash
npm test
```

The end-to-end tests drive a windowless web build of VSCodium. Download it once into `.vscodium-test/server` (`vscodium-reh-web-linux-x64-*.tar.gz` from the [VSCodium releases](https://github.com/VSCodium/vscodium/releases)), install the browser with `npx playwright install chromium`, and run:

```bash
npm run test:e2e
```

It installs the `.vsix` into `.vscodium-test/ext`, so your VSCodium is not touched. `node --test --import tsx verify/check-edits.ts` checks with the real `dotnet` that solution edits never delete a file.

## Licence

[MIT](LICENSE). The licences of the bundled packages are in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt). C# Dev Kit, Visual Studio and VS Code are Microsoft products; this project is not affiliated with Microsoft.
