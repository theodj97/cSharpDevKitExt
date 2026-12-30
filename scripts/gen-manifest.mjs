// Writes package.json "contributes" and package.nls.json from one table. Translations are in i18n/ (scripts/i18n.mjs).
import fs from 'node:fs';
const en = {};
const nls = (key, text) => { en[key] = text; return `%${key}%`; };
const P = 'sharpbench';
const SHARP = 'Sharp Bench';

// id, category, title, icon, palette condition ('' always, false never)
const commands = [
  ['openSolution', '.NET', 'Switch Solution', 'folder-opened'],
  ['openWorkspaceMode', '.NET', 'Open Without a Solution', 'folder'],
  ['resolveDegradedEditor', '.NET', 'Reload Solution and Check Health', 'debug-restart'],
  ['showFailedProjectInDoctor', '.NET', 'Open Health Check to Fix Project', 'warning', false],
  ['addNewProject', '.NET', 'New Project...', 'new-folder'],
  ['addNewProjectFromNewFileMenu', '', '.NET: New Project...', '', false],
  ['addNewProjectToFolder', '', 'New .NET Project...', '', false],
  ['addNewFile', '.NET', 'New File...', 'new-file', `${P}.solutionOpened`],
  ['addNewFileFromNewFileMenu', '', '.NET: New File...', '', false],
  ['addNewFileToFolder', '', 'New .NET File...', '', false],
  ['addProjectReference', '.NET', 'Add Project Reference', 'add'],
  ['removeProjectReference', '.NET', 'Remove Project Reference', 'close'],
  ['addExistingProject', '.NET', 'Add Existing Project...', '', `${P}.solutionOpened`],
  ['removeProject', '.NET', 'Remove Project from Active Solution...', '', `${P}.solutionOpened`],
  ['addProjectToSolutionFromExplorer', '.NET', 'Add to Open Solution', '', false],
  ['addLinkedFile', '.NET', 'Add Linked File...', '', `${P}.solutionOpened`],
  ['newSolutionFolder', '.NET', 'New Solution Folder...', 'new-folder', `${P}.editableSolution`],
  ['renameSolutionFolder', '.NET', 'Rename Solution Folder...', '', false],
  ['removeSolutionFolder', '.NET', 'Remove Solution Folder', '', false],
  ['deleteSelected', '.NET', 'Remove Selected Item', '', false],
  ['buildSolution', '.NET', 'Build', 'tools'],
  ['rebuildSolution', '.NET', 'Rebuild', ''],
  ['cleanSolution', '.NET', 'Clean', ''],
  ['restoreSolution', '.NET', 'Restore', ''],
  ['publish', '.NET', 'Publish', ''],
  ['buildFolder', '.NET', 'Build', '', false],
  ['rebuildFolder', '.NET', 'Rebuild', '', false],
  ['cleanFolder', '.NET', 'Clean', '', false],
  ['restoreFolder', '.NET', 'Restore', '', false],
  ['publishFolder', '.NET', 'Publish', '', false],
  ['cancelBuild', '.NET', 'Cancel Build', 'debug-stop', `${P}.buildInProgress`],
  ['debug.hotReload', 'Debug', 'Hot Reload (dotnet watch)', 'flame'],
  ['debug.showHotReloadPanel', 'Debug', 'Show Hot Reload output', ''],
  ['debug.projectDebugLaunch', 'Debug', 'Start New Instance', 'debug-alt'],
  ['debug.noDebugProjectLaunch', 'Debug', 'Start without Debugging', 'play'],
  ['debug.stepIntoProjectLaunch', 'Debug', 'Step into New Instance', ''],
  ['debug.fileLaunch', 'Debug', 'Debug project associated with this file', 'debug-alt'],
  ['debug.noDebugFileLaunch', 'Debug', 'Run project associated with this file', 'play'],
  ['debug.debugProperties', '.NET', 'Debug Properties', ''],
  ['debug.selectStartupProject', '.NET', 'Select C# Startup Project', ''],
  ['debug.selectLaunchTargetFramework', '.NET', 'Select Launch Target Framework', ''],
  ['debug.selectLaunchConfiguration', '.NET', 'Select Launch Configuration', ''],
  ['checkHealth', 'C#', 'Check Health', 'pulse'],
  ['checkDotnetRequirements', 'C#', 'Check .NET Requirements', ''],
  ['addNuGetPackage', 'NuGet', 'Add NuGet Package...', 'add', `${P}.solutionOpened`],
  ['updateNuGetPackage', 'NuGet', 'Update NuGet Package...', 'arrow-up', `${P}.solutionOpened`],
  ['removeNuGetPackage', 'NuGet', 'Remove NuGet Package...', 'trash', `${P}.solutionOpened`],
  ['checkVulnerablePackages', 'NuGet', 'Check for Vulnerable Packages', 'shield', `${P}.solutionOpened`],
  ['selectActiveConfiguration', '.NET', 'Select a Configuration...', 'settings', `${P}.solutionOpened`],
  ['openCoverageReport', '.NET', 'Open Coverage Report...', ''],
  ['saveSolutionFile', '.NET', 'Create a Solution File', 'save'],
  ['collectLogs', '.NET', 'Collect Sharp Bench Logs', ''],
  ['manageUserSecrets', '.NET', 'Manage User Secrets', 'key'],
  ['revealInProjectDetails', '.NET', 'Reveal in C# Project Details', ''],
  ['revealInExplorer', '.NET', 'Reveal in Explorer', '', false],
  ['runDesignTimeBuild', '.NET', 'Run Design-Time Build', '', `${P}.solutionOpened`],
  ['runDesignTimeBuildWithBinlog', '.NET', 'Run Design-Time Build with Binary Log', '', `${P}.solutionOpened`],
  ['projectDetails.collapseAll', '.NET', 'Collapse All in C# Project Details', 'collapse-all'],
  ['refresh', '.NET', 'Refresh C# Project Details', 'refresh'],
  ['openSettings', SHARP, 'Open Settings', 'gear'],
];

// key, type, default, English, Spanish, extra
const bool = 'boolean', str = 'string';
const settings = [
  ['dotnet.autoDetect', str, 'on', 'Controls auto detection of dotnet tasks.', { enum: ['off', 'on'] }],
  ['dotnet.msbuild.languageService.enabled', bool, true, 'Completion and hover in project files.'],
  ['dotnet.enablePublishIssuesToProblems', bool, true, 'Show projects that fail to load in the Problems panel.'],
  ['dotnet.build.skipAnalyzersForImplicitBuilds', bool, true, 'Skip analyzers in the build that runs before Run, Debug or Test.'],
  ['dotnet.build.useMultithreadedMSBuild', bool, false, 'Pass -mt to MSBuild so projects build on threads.'],
  ['dotnet.projectsystem.msbuildBinlogs', str, 'off', 'Capture MSBuild binary logs for builds. Logs can contain sensitive data.', { enum: ['off', 'failures', 'always'] }],
  ['dotnet.testWindow.discoverTestsFromSource', bool, true, 'Find tests in C# source files without building.'],
  ['dotnet.testWindow.disableBuildOnRun', bool, false, 'Do not build before running tests.'],
  ['dotnet.testWindow.skipTargetFrameworkCompatibilityCheck', bool, false, 'Run tests even when the target runtime seems to be missing.'],
  ['dotnet.testWindow.dotnetPath', str, '', 'Path of a dotnet executable used only for tests.', { scope: 'machine' }],
  ['dotnet.projectSdkPath', str, undefined, 'Path of the dotnet executable that selects the .NET SDK.', { scope: 'machine' }],
  ['dotnet.projectRuntimePath', str, undefined, 'Path of a .NET installation used to run your projects.', { scope: 'machine' }],
  ['dotnet.suppressSdkInstallView', bool, true, 'Do not open the health check by itself when the SDK is missing.'],
  ['dotnet.debug.suppressInvalidDebugTypeWarning', bool, false, 'Do not warn about a DebugType the debugger cannot read.'],
  ['csharp.debug.hotReloadOnSave', bool, true, 'Hot Reload (dotnet watch) applies changes when a file is saved.'],
  ['csharp.debug.hotReloadVerbosity', str, 'minimal', 'Detail of the Hot Reload output.', { enum: ['minimal', 'detailed', 'diagnostic'] }],
  ['sharpbench.testCodeLens', bool, true, 'Show "Run Test" and "Debug Test" above each test.'],
  ['nuget.includePrereleasePackageVersions', bool, false, 'Include prerelease packages in NuGet operations.'],
];

const s = `${P}.solutionOpened`;
const projectRes = 'resourceScheme == file && resourceExtname == .csproj';
const solutionRes = 'resourceScheme == file && (resourceExtname == .sln || resourceExtname == .slnx || resourceExtname == .slnf)';
const buildRes = 'resourceScheme == file && (resourceExtname == .csproj || resourceExtname == .sln || resourceExtname == .slnx || resourceExtname == .slnf)';
const folderRes = `explorerResourceIsFolder && resourcePath in ${P}.foldersWithProjects`;
const m = (command, when, group) => ({ command: `${P}.${command}`, ...(when ? { when } : {}), ...(group ? { group } : {}) });
const sub = (submenu, when, group) => ({ submenu: `${P}.${submenu}`, ...(when ? { when } : {}), group });
const tree = `view == ${P}.solutionExplorer`;
const onProject = `${tree} && viewItem == Project`;
const onSolution = `${tree} && viewItem == Solution`;
const onSolutionOrFolder = `${tree} && viewItem =~ /^(Solution|SolutionFolder)$/ && ${P}.editableSolution`;
const onSolutionFolder = `${tree} && viewItem == SolutionFolder && ${P}.editableSolution`;
const onBuildable = `${tree} && viewItem =~ /^(Solution|SolutionFolder|Project)$/`;
const onPublishable = `${tree} && viewItem =~ /^(Solution|Project)$/`;

const menus = {
  'explorer/context': [
    m('openSolution', solutionRes, 'navigation@90'),
    m('addNewFileToFolder', `${s} && explorerResourceIsFolder`, 'navigation@7'),
    m('addNewProjectToFolder', `explorerResourceIsFolder`, 'navigation@8'),
    m('revealInProjectDetails', `${s} && resourceScheme == file && (resourceExtname == .cs || resourceExtname == .csproj)`, 'navigation@21'),
    m('addProjectToSolutionFromExplorer', `${s} && ${projectRes} && resourcePath not in ${P}.loadedProjects`, 'navigation@2'),
    sub('solutionFileManagement', `${s} && ${solutionRes}`, '2_workspace@4'),
    ...['buildSolution', 'rebuildSolution', 'cleanSolution', 'restoreSolution', 'publish'].map((c, i) => m(c, buildRes, `2_${P}_1_build@${i + 1}`)),
    ...['buildFolder', 'rebuildFolder', 'cleanFolder', 'restoreFolder', 'publishFolder'].map((c, i) => m(c, folderRes, `2_${P}_1_build@${i + 1}`)),
    sub('projectLaunch', `(${projectRes}) || (${folderRes})`, `2_${P}_2_run@1`),
    m('addProjectReference', `(${projectRes}) || (${folderRes})`, `2_${P}_3_project@1`),
    m('removeProjectReference', `(${projectRes}) || (${folderRes})`, `2_${P}_3_project@2`),
    sub('nuget', `(${projectRes}) || (${folderRes})`, `2_${P}_3_project@3`),
    m('manageUserSecrets', `(${projectRes}) || (${folderRes})`, `2_${P}_3_project@4`),
  ],
  'file/newFile': [m('addNewProjectFromNewFileMenu', '', '.NET'), m('addNewFileFromNewFileMenu', s, '.NET')],
  'view/title': [
    m('buildSolution', tree, 'navigation@1'), m('addNewProject', tree, 'navigation@2'), m('refresh', tree, 'navigation@3'),
    m('projectDetails.collapseAll', tree, 'navigation@4'), m('openSolution', tree, '1@1'), m('selectActiveConfiguration', tree, '1@2'),
    m('checkHealth', tree, '2@1'), m('openSettings', tree, '2@2'),
  ],
  'view/item/context': [
    ...['buildSolution', 'rebuildSolution', 'cleanSolution', 'restoreSolution'].map((c, i) => m(c, onBuildable, `2_build@${i + 1}`)),
    m('publish', onPublishable, '2_build@5'),
    m('buildSolution', onBuildable, 'inline@3'),
    sub('projectLaunch', onProject, '1_run@1'),
    m('debug.selectStartupProject', onProject, '1_run@2'),
    m('debug.selectLaunchConfiguration', onProject, '1_run@3'),
    m('debug.debugProperties', onProject, '1_run@4'),
    m('addNewFileToFolder', `${tree} && viewItem =~ /^(Project|Folder)$/`, '3_add@1'),
    m('addLinkedFile', onProject, '3_add@2'),
    m('addProjectReference', `${tree} && viewItem =~ /^(Project|ProjectDependenciesFolder|Dependencies)$/`, '3_project@1'),
    m('removeProjectReference', onProject, '3_project@2'),
    m('removeProjectReference', `${tree} && viewItem == ProjectDependency`, 'inline@1'),
    sub('nuget', onProject, '3_project@3'),
    m('manageUserSecrets', onProject, '3_project@4'),
    m('removeProject', onProject, '4_remove@1'),
    m('addNewProject', `${tree} && viewItem =~ /^(Solution|SolutionFolder)$/`, '3_add@1'),
    m('addExistingProject', `${tree} && viewItem =~ /^(Solution|SolutionFolder)$/`, '3_add@2'),
    m('newSolutionFolder', onSolutionOrFolder, '3_add@4'),
    m('renameSolutionFolder', onSolutionFolder, '3_folder@1'),
    m('removeSolutionFolder', onSolutionFolder, '3_folder@2'),
    m('openSolution', `${onSolution} && ${P}.hasMultipleSolutions`, 'navigation@22'),
    m('saveSolutionFile', `${onSolution} && ${P}.generatedSolution`, '3_add@3'),
    m('selectActiveConfiguration', onSolution, '4_config@1'),
    m('revealInExplorer', `${tree} && viewItem =~ /^(Solution|Project|Folder|File)$/`, 'navigation@21'),
    m('addNuGetPackage', `${tree} && viewItem == PackageDependenciesFolder`, 'inline@1'),
    m('updateNuGetPackage', `${tree} && viewItem == PackageDependency`, 'inline@1'),
    m('removeNuGetPackage', `${tree} && viewItem == PackageDependency`, 'inline@2'),
  ],
  'editor/title': [m('openSolution', `${P}.activeFileOutsideSolution`, 'navigation@0')],
  'editor/title/context': [
    m('openSolution', `resourceScheme == file && resourcePath in ${P}.outsideFiles`, 'navigation@0'),
    m('openWorkspaceMode', `resourceScheme == file && resourcePath in ${P}.outsideFiles`, 'navigation@1'),
  ],
  'debug/toolBar': [m('debug.hotReload', `debugType == coreclr && ${s}`, 'navigation@65')],
  'editor/title/run': [m('debug.noDebugFileLaunch', `editorLangId == csharp && ${s}`, 'navigation@0'), m('debug.fileLaunch', `editorLangId == csharp && ${s}`, 'navigation@1')],
  [`${P}.nuget`]: [m('addNuGetPackage', '', '1@1'), m('updateNuGetPackage', '', '1@2'), m('removeNuGetPackage', '', '1@3')],
  [`${P}.projectLaunch`]: [m('debug.projectDebugLaunch', '', '1@1'), m('debug.noDebugProjectLaunch', '', '1@2'), m('debug.stepIntoProjectLaunch', '', '1@3'), m('debug.hotReload', '', '2@1')],
  [`${P}.solutionFileManagement`]: [m('addNewProject', '', '1@1'), m('addExistingProject', '', '1@2'), m('removeProject', '', '1@3')],
};
menus.commandPalette = commands.filter((c) => c[4] !== undefined && c[4] !== '').map((c) => ({ command: `${P}.${c[0]}`, when: c[4] === false ? 'false' : c[4] }));

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
Object.assign(pkg, {
  description: nls('description', 'C# project details, solution, tests, debugging and NuGet for any editor compatible with VS Code extensions.'),
  categories: ['Programming Languages', 'Testing', 'Debuggers'],
  icon: 'media/icon.png',
  l10n: './l10n',
  // A pack member, not a dependency: an editor whose gallery lacks it still installs this extension.
  extensionPack: ['muhammad-sammy.csharp'],
  extensionKind: ['workspace'],
  capabilities: { untrustedWorkspaces: { supported: false, description: nls('untrusted', 'Building and testing run code from the folder.') }, virtualWorkspaces: false },
  activationEvents: ['workspaceContains:**/*.{sln,slnx,csproj}', 'onLanguage:csharp', 'onDebugResolve:dotnet', 'onDebugInitialConfigurations', 'onDebugDynamicConfigurations:dotnet', 'onTaskType:dotnet'],
});
delete pkg.extensionDependencies;
pkg.contributes = {
  commands: commands.map(([id, category, title, icon]) => ({ command: `${P}.${id}`, title: nls(`cmd.${id}`, title), ...(category ? { category } : {}), ...(icon ? { icon: `$(${icon})` } : {}) })),
  configuration: {
    title: SHARP,
    properties: Object.fromEntries(settings.map(([key, type, def, text, extra]) => [key, { type, ...(def === undefined ? {} : { default: def }), markdownDescription: nls(`cfg.${key}`, text), ...extra }])),
  },
  configurationDefaults: {
    // Sharp Bench launches without launch.json, so the C# extension need not offer to create one.
    'csharp.suppressBuildAssetsNotification': true,
    // Use the Roslyn language server, as C# Dev Kit does; this C# extension starts OmniSharp by default.
    'dotnet.server.useOmnisharp': false,
    // Its "Run Test" links fail with that server; Sharp Bench draws its own.
    'dotnet.codeLens.enableTestsCodeLens': false,
    'explorer.fileNesting.enabled': true,
    'explorer.fileNesting.expand': false,
    'explorer.fileNesting.patterns': { '*.csproj': '${capture}.csproj.user', '*.resx': '${capture}.Designer.cs, ${capture}.*.resx', '*.settings': '${capture}.Designer.cs' },
  },
  views: { explorer: [{ id: `${P}.solutionExplorer`, name: nls('view.solution', 'C# Project Details'), icon: 'media/solution.svg', contextualTitle: SHARP, visibility: 'visible' }] },
  viewsWelcome: [
    { view: `${P}.solutionExplorer`, contents: nls('welcome.empty', 'No .NET solution or project here yet.\n[New Project](command:sharpbench.addNewProject)\n[Open Folder](command:vscode.openFolder)\n[Open Solution](command:sharpbench.openSolution)\n[Check Health](command:sharpbench.checkHealth)') },
    { view: 'testing', contents: nls('welcome.test', 'No C# tests found. Open a solution with a test project.\n[Open Solution](command:sharpbench.openSolution)'), when: `${P}.dotnetDetected` },
    { view: 'explorer', contents: nls('welcome.explorer', 'You can also create a new .NET project.\n[Create .NET Project](command:sharpbench.addNewProject)'), when: 'workspaceFolderCount == 0' },
  ],
  submenus: [
    { id: `${P}.projectLaunch`, label: nls('sub.debug', 'Debug') },
    { id: `${P}.nuget`, label: nls('sub.nuget', 'C# Package Management') },
    { id: `${P}.solutionFileManagement`, label: nls('sub.solution', 'Solution File Management') },
  ],
  menus,
  keybindings: [
    { command: `${P}.deleteSelected`, key: 'delete', mac: 'cmd+backspace', when: `focusedView == ${P}.solutionExplorer && !inputFocus` },
    { command: `${P}.renameSolutionFolder`, key: 'f2', when: `focusedView == ${P}.solutionExplorer && !inputFocus && ${P}.editableSolution` },
  ],
  taskDefinitions: [{ type: 'dotnet', required: ['task'], properties: {
    task: { type: 'string', description: nls('task.task', 'The dotnet command: build, clean, restore, test, publish or watch.') },
    file: { type: 'string', description: nls('task.file', 'Project or solution file.') },
  } }],
  languages: [{ id: 'msbuild', aliases: ['MSBuild'], extensions: ['.csproj', '.fsproj', '.vbproj', '.props', '.targets', '.tasks'], filenamePatterns: ['*.csproj.user'], configuration: './syntaxes/msbuild.language.json' }],
  grammars: [{ language: 'msbuild', scopeName: 'text.xml.msbuild', path: './syntaxes/msbuild.tmLanguage.json' }],
  jsonValidation: [
    { fileMatch: ['appsettings.json', 'appsettings.*.json'], url: 'https://json.schemastore.org/appsettings.json' },
    { fileMatch: 'launchSettings.json', url: 'https://json.schemastore.org/launchsettings.json' },
  ],
  debuggers: undefined,
};
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
fs.writeFileSync('package.nls.json', JSON.stringify(en, null, 2) + '\n');
(await import('./i18n.mjs')).generate();
