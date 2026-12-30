<div align="center">

<img src="media/icon.png" alt="Sharp Bench" width="96">

# Sharp Bench

**The C# project workflow of C# Dev Kit, built only on open tools, for any editor that runs VS Code extensions.**

Project details · Solution editing · Tests · Debugging · NuGet · 14 languages

**English** · [Español](README.es.md)

</div>

![A solution open in the C# Project Details view](docs/screenshots/tree.png)

## Contents

- [What it is](#what-it-is)
- [Why it runs in any editor](#why-it-runs-in-any-editor)
- [Requirements](#requirements)
- [Installation](#installation)
- [Getting started](#getting-started)
- [Features](#features)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Settings](#settings)
- [Languages](#languages)
- [Compared with C# Dev Kit](#compared-with-c-dev-kit)
- [Limitations](#limitations)
- [Troubleshooting](#troubleshooting)
- [Privacy and safety](#privacy-and-safety)
- [How it works](#how-it-works)
- [Development](#development)
- [Licence](#licence)

## What it is

Sharp Bench adds to your editor what you need to work on a .NET solution without opening an IDE: a view of the solution and its projects, a test explorer, one-key debugging, NuGet package management and the everyday operations on projects and references.

It is an independent implementation, written from scratch. It contains no Microsoft code, icons or binaries. It needs no account, sign-in or subscription.

It does not replace the C# language extension. It sits on top of one, which provides IntelliSense (Roslyn) and the debug engine.

## Why it runs in any editor

C# Dev Kit is licensed for Microsoft's editors only. Sharp Bench is MIT licensed and uses only the public extension API and the `dotnet` command line, so nothing ties it to one editor.

| Your editor | C# extension it uses | State |
|---|---|---|
| Visual Studio Code | [`muhammad-sammy.csharp`](https://open-vsx.org/extension/muhammad-sammy/csharp), installed from its `.vsix` | Tested with the end-to-end suite |
| Visual Studio Code | [`ms-dotnettools.csharp`](https://marketplace.visualstudio.com/items?itemName=ms-dotnettools.csharp) | Supported; not covered by the suite |
| Open-source builds and forks that install from Open VSX | [`muhammad-sammy.csharp`](https://open-vsx.org/extension/muhammad-sammy/csharp) | Tested with the end-to-end suite on one open-source build |
| Any other host of the VS Code extension API (1.106 or later) | Either of the two | Should work; not tested |

The same `.vsix` file is used everywhere. You do not choose a variant: at start, the extension looks for whichever C# extension is installed. If there is none, it offers to install the one that fits your editor.

"Tested" means the packaged `.vsix` driven through the user interface of the editor's web build on Linux. Desktop windows on Windows and macOS have not been tested.

## Requirements

- An editor compatible with VS Code extensions, version 1.106 or later.
- The [.NET SDK](https://dotnet.microsoft.com/download). `dotnet --version` must answer. Tested with SDK 10; older SDKs are untested, and `.slnx` files need 9.0.200 or later.
- A C# extension (see the table above).
- To build the package yourself: Node.js 22 or later.

## Installation

### 1. Build the package

```bash
npm ci
```

```bash
npm run package
```

This writes `dist/sharp-bench-<version>.vsix`.

### 2. Install it

Any of these, in whichever editor you use:

- **From the interface:** open the Extensions view, open its "…" menu, choose **Install from VSIX…** and pick the file.
- **From the command line:** run your editor's command with `--install-extension dist/sharp-bench-<version>.vsix`. In Visual Studio Code that command is `code`.
- **Remote folders** (WSL, SSH, containers): connect first, then install from the Extensions view of that window, so the extension runs where your code is.

The package lists [`muhammad-sammy.csharp`](https://open-vsx.org/extension/muhammad-sammy/csharp) in its extension pack, so an editor that installs from Open VSX may install it along with Sharp Bench. If you prefer another C# extension, you can disable or uninstall that one.

Do not enable Sharp Bench and C# Dev Kit in the same window: both manage the same solution.

## Getting started

1. **Open a folder** that has a `.sln`, `.slnx` or `.slnf` file, or just `.csproj` projects. Accept workspace trust: building and testing run code from the folder.
2. The **C# Project Details** view appears in the Explorer side bar. With several solutions, one opens and you can switch from the "…" menu.
3. NuGet packages are **restored** automatically the first time.
4. Open a C# file and press **F5**. Choose ".NET 5+ and .NET Core" if asked, then the startup project. No `launch.json` is needed.
5. Open the **Testing** view. xUnit, NUnit and MSTest tests are listed, and each one has **Run Test | Debug Test** above it in the code.

## Features

### Solution and projects

- Tree of the solution: solution folders, projects, folders, nested files and dependencies (packages, projects, frameworks).
- Create, open and switch solutions, or work on every project of a folder without one.
- **Solution folders:** create, rename and remove them, build one, or add projects into one.
- New projects and files from your `dotnet new` templates. Add existing projects, project references and linked files.
- Removing something from a solution never deletes files.

### Build, run and debug

- Build, rebuild, clean and restore for the solution, a solution folder or a project, with errors in the Problems panel. Cancel at any time.
- Publish an application project.
- Startup project, launch profiles from `launchSettings.json`, target framework and configuration.
- Start with or without the debugger, step into a new instance, and F5 with no configuration file.
- Hot Reload through `dotnet watch`.
- A `dotnet` task type for `tasks.json`.

### Tests

- Discovery from source without building. The Testing view follows saved files; the links above the code follow what you type.
- Run or debug one test, a class, a project or everything, from the Testing view or from the code.
- Failure messages with file and line.
- Code coverage with `coverlet.collector`.

![Test results in the editor and in the Testing view](docs/screenshots/tests.png)

### NuGet

- Search your configured sources, install, update and remove packages.
- Packages with known vulnerabilities are marked in the tree.
- Prereleases, if you turn them on.

### Project files

- Highlighting, completion and hover in `.csproj`, `.props` and `.targets`, including package names and versions.
- Schemas for `appsettings.json` and `launchSettings.json`.
- File nesting for `.resx`, `.settings` and `.csproj.user`.

### Diagnostics

- **C#: Check Health** reports the SDK, the runtimes, the C# extension, the debugger, each project and the NuGet sources.
- Design-time build, with or without a binary log.
- Collect the logs into one file.

## Keyboard shortcuts

| Key | Where | Action |
|---|---|---|
| `F5` | A C# file | Start debugging |
| `Shift+F5` | While debugging | Stop |
| `Delete` (`⌘⌫` on macOS) | A project, solution folder, package or reference in the tree | Remove it (asks first) |
| `F2` | A solution folder in the tree | Rename it |

The main actions are also in the command palette, and each item's actions are in its right-click menu.

## Settings

The setting names are those of C# Dev Kit, so an existing `settings.json` keeps working.

| Setting | Default | What it does |
|---|---|---|
| `dotnet.autoDetect` | `on` | Offer `dotnet` tasks automatically. |
| `dotnet.msbuild.languageService.enabled` | `true` | Completion and hover in project files. |
| `dotnet.enablePublishIssuesToProblems` | `true` | Show projects that fail to load in Problems. |
| `dotnet.build.skipAnalyzersForImplicitBuilds` | `true` | Faster builds before Run, Debug and Test. |
| `dotnet.build.useMultithreadedMSBuild` | `false` | Pass `-mt` to MSBuild. |
| `dotnet.projectsystem.msbuildBinlogs` | `off` | Capture binary logs: `off`, `failures` or `always`. |
| `dotnet.testWindow.discoverTestsFromSource` | `true` | List tests without building. |
| `dotnet.testWindow.disableBuildOnRun` | `false` | Do not build before running tests. |
| `dotnet.testWindow.skipTargetFrameworkCompatibilityCheck` | `false` | Run tests even if a runtime seems missing. |
| `dotnet.testWindow.dotnetPath` | | A `dotnet` executable used only for tests. |
| `dotnet.projectSdkPath` | | The `dotnet` executable that selects the SDK. |
| `dotnet.projectRuntimePath` | | A .NET installation used to run your projects. |
| `dotnet.suppressSdkInstallView` | `true` | Do not open the health check by itself. |
| `dotnet.debug.suppressInvalidDebugTypeWarning` | `false` | Silence the `DebugType` warning. |
| `csharp.debug.hotReloadOnSave` | `true` | Apply Hot Reload changes on save. |
| `csharp.debug.hotReloadVerbosity` | `minimal` | Detail of the Hot Reload output. |
| `nuget.includePrereleasePackageVersions` | `false` | Include prereleases. |
| `sharpbench.testCodeLens` | `true` | Show Run Test and Debug Test above each test. |

## Languages

The interface follows the display language of your editor. Commands, menus, settings, views and messages are available in:

English · Čeština · Deutsch · Español · Français · Italiano · 日本語 · 한국어 · Polski · Português (Brasil) · Русский · Türkçe · 简体中文 · 繁體中文

To change it, install the language pack you want and run **Configure Display Language**.

The translations have not been reviewed by native speakers. Corrections are welcome: each language is one file in [`i18n/`](i18n), from English text to translation. After editing it, run `node scripts/gen-manifest.mjs`.

Messages that come from `dotnet` or the compiler follow the language of the SDK.

## Compared with C# Dev Kit

Measured against the public manifest of C# Dev Kit 11.19.108: **59 of its 65 commands** and **17 of its 28 settings** are present. The six missing commands need a Microsoft account or licence, GitHub Copilot, or C# Dev Kit's own server process. The full table, with the reason for each gap, is in [docs/parity.md](docs/parity.md).

Besides the gaps, these behave differently:

- **Hot Reload works without the debugger** (`dotnet watch`). If you ask for it while debugging, it offers to stop first.
- **With the open-source C# extension the debugger is netcoredbg**, which has no Edit and Continue and cannot evaluate some complex expressions.
- **Builds use `dotnet build`**, not BuildX.
- **Publish publishes one application project** and asks which, not the whole solution.

## Limitations

- The cases of a `[Theory]` or `[TestCase]` test show as **one test**, which fails if any case fails.
- Tests that the source does not show (inherited or generated) appear after you run them.
- In an NUnit fixture with arguments, running one test runs the whole fixture, and any class whose name starts the same way.
- Projects that use only Microsoft.Testing.Platform (without VSTest) may not run from the Testing view.
- **Not tested:** .NET Framework 4.x, and desktop editors on Windows and macOS.

## Troubleshooting

| Symptom | What to do |
|---|---|
| The view is empty | Open the folder that contains the solution, or run **.NET: Switch Solution**. |
| "The .NET SDK was not found" | Install the SDK, or set `dotnet.projectSdkPath`. |
| No IntelliSense or no debugger | Install a C# extension, then open a C# file once so it downloads its debugger. |
| A project shows an error icon | Hover over it, expand it, or look at the Problems panel to read the reason. |
| Tests do not appear | Check that the project references a test framework and that the solution contains it. |
| Coverage is empty | Add the package `coverlet.collector` to the test project. |

If that does not help, run **C#: Check Health**, read the **Sharp Bench** output channel, or run **.NET: Collect Sharp Bench Logs**. Read that file before you share it: it contains paths from your machine.

## Privacy and safety

- **No telemetry.** The extension sends nothing anywhere. NuGet search and vulnerability checks contact the package sources you configured.
- **Trusted folders only.** It does not activate in an untrusted workspace, because building runs code from the folder.
- **Your files are safe.** No command deletes a source file. Solution edits go through `dotnet`, except solution folders, which `dotnet` cannot edit; those edits are checked against `dotnet sln list` by the tests.

## How it works

| Need | Provided by |
|---|---|
| IntelliSense, refactoring | The C# extension you have installed (Roslyn) |
| Debugging | Its debug engine, driven through the `coreclr` configuration |
| Project model | `dotnet msbuild -getProperty -getItem` |
| Solution and project edits | `dotnet sln`, `dotnet add`, `dotnet remove`, `dotnet new` |
| Tests | `dotnet test` with TRX results and Cobertura coverage |
| Interface | The VS Code extension API: tree view, Testing API, tasks |

## Development

```bash
npm test
```

```bash
node --test --import tsx verify/check-edits.ts
```

The first runs the unit tests. The second runs random solution edits with the real `dotnet` and checks that no source file disappears.

The end-to-end suite drives a windowless web build of an editor with a headless browser. Put the server of the open-source build (`*-reh-web-linux-x64`) in `.editor-test/server`, install the C# extension and the browser (`npx playwright install chromium`), and run:

```bash
npm run test:e2e
```

To run it against Visual Studio Code, put its web server in `.editor-test/vscode` and set `EDITOR_UNDER_TEST=vscode`. Both use their own data folders, so your editor is not touched.

Icons are generated by `node scripts/icons.mjs`, the manifest and translations by `node scripts/gen-manifest.mjs`, and the parity table by `python3 scripts/parity.py`.

## Licence

[MIT](LICENSE). Licences of the bundled packages are in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

C# Dev Kit, Visual Studio and Visual Studio Code are products of Microsoft. This project is not affiliated with Microsoft.
