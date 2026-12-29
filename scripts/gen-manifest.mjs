// Writes package.json "contributes" and the package.nls files from one table, so no text lacks a translation.
import fs from 'node:fs';
const en = {}, es = {};
const nls = (key, a, b) => { en[key] = a; es[key] = b; return `%${key}%`; };
const P = 'sharpbench';
const SHARP = 'Sharp Bench';

// id, category, English, Spanish, icon, palette condition ('' always, false never)
const commands = [
  ['openSolution', '.NET', 'Switch Solution', 'Cambiar de solución', 'folder-opened'],
  ['openWorkspaceMode', '.NET', 'Open Without a Solution', 'Abrir sin solución', 'folder'],
  ['resolveDegradedEditor', '.NET', 'Reload Solution and Check Health', 'Recargar la solución y comprobar el estado', 'debug-restart'],
  ['showFailedProjectInDoctor', '.NET', 'Open Health Check to Fix Project', 'Abrir la comprobación para arreglar el proyecto', 'warning', false],
  ['addNewProject', '.NET', 'New Project...', 'Nuevo proyecto...', 'new-folder'],
  ['addNewProjectFromNewFileMenu', '', '.NET: New Project...', '.NET: Nuevo proyecto...', '', false],
  ['addNewProjectToFolder', '', 'New .NET Project...', 'Nuevo proyecto .NET...', '', false],
  ['addNewFile', '.NET', 'New File...', 'Nuevo archivo...', 'new-file', `${P}.solutionOpened`],
  ['addNewFileFromNewFileMenu', '', '.NET: New File...', '.NET: Nuevo archivo...', '', false],
  ['addNewFileToFolder', '', 'New .NET File...', 'Nuevo archivo .NET...', '', false],
  ['addProjectReference', '.NET', 'Add Project Reference', 'Añadir referencia a proyecto', 'add'],
  ['removeProjectReference', '.NET', 'Remove Project Reference', 'Quitar referencia a proyecto', 'close'],
  ['addExistingProject', '.NET', 'Add Existing Project...', 'Añadir proyecto existente...', '', `${P}.solutionOpened`],
  ['removeProject', '.NET', 'Remove Project from Active Solution...', 'Quitar proyecto de la solución...', '', `${P}.solutionOpened`],
  ['addProjectToSolutionFromExplorer', '.NET', 'Add to Open Solution', 'Añadir a la solución abierta', '', false],
  ['addLinkedFile', '.NET', 'Add Linked File...', 'Añadir archivo vinculado...', '', `${P}.solutionOpened`],
  ['buildSolution', '.NET', 'Build', 'Compilar', 'tools'],
  ['rebuildSolution', '.NET', 'Rebuild', 'Recompilar', ''],
  ['cleanSolution', '.NET', 'Clean', 'Limpiar', ''],
  ['restoreSolution', '.NET', 'Restore', 'Restaurar paquetes', ''],
  ['publish', '.NET', 'Publish', 'Publicar', ''],
  ['buildFolder', '.NET', 'Build', 'Compilar', '', false],
  ['rebuildFolder', '.NET', 'Rebuild', 'Recompilar', '', false],
  ['cleanFolder', '.NET', 'Clean', 'Limpiar', '', false],
  ['restoreFolder', '.NET', 'Restore', 'Restaurar paquetes', '', false],
  ['publishFolder', '.NET', 'Publish', 'Publicar', '', false],
  ['cancelBuild', '.NET', 'Cancel Build', 'Cancelar la compilación', 'debug-stop', `${P}.buildInProgress`],
  ['debug.hotReload', 'Debug', 'Hot Reload (dotnet watch)', 'Recarga activa (dotnet watch)', 'flame'],
  ['debug.showHotReloadPanel', 'Debug', 'Show Hot Reload output', 'Mostrar la salida de recarga activa', ''],
  ['debug.projectDebugLaunch', 'Debug', 'Start New Instance', 'Iniciar nueva instancia', 'debug-alt'],
  ['debug.noDebugProjectLaunch', 'Debug', 'Start without Debugging', 'Iniciar sin depurar', 'play'],
  ['debug.stepIntoProjectLaunch', 'Debug', 'Step into New Instance', 'Iniciar paso a paso', ''],
  ['debug.fileLaunch', 'Debug', 'Debug project associated with this file', 'Depurar el proyecto de este archivo', 'debug-alt'],
  ['debug.noDebugFileLaunch', 'Debug', 'Run project associated with this file', 'Ejecutar el proyecto de este archivo', 'play'],
  ['debug.debugProperties', '.NET', 'Debug Properties', 'Propiedades de depuración', ''],
  ['debug.selectStartupProject', '.NET', 'Select C# Startup Project', 'Elegir el proyecto de inicio', ''],
  ['debug.selectLaunchTargetFramework', '.NET', 'Select Launch Target Framework', 'Elegir la plataforma de destino', ''],
  ['debug.selectLaunchConfiguration', '.NET', 'Select Launch Configuration', 'Elegir el perfil de inicio', ''],
  ['checkHealth', 'C#', 'Check Health', 'Comprobar el estado', 'pulse'],
  ['checkDotnetRequirements', 'C#', 'Check .NET Requirements', 'Comprobar los requisitos de .NET', ''],
  ['addNuGetPackage', 'NuGet', 'Add NuGet Package...', 'Añadir paquete NuGet...', 'add', `${P}.solutionOpened`],
  ['updateNuGetPackage', 'NuGet', 'Update NuGet Package...', 'Actualizar paquete NuGet...', 'arrow-up', `${P}.solutionOpened`],
  ['removeNuGetPackage', 'NuGet', 'Remove NuGet Package...', 'Quitar paquete NuGet...', 'trash', `${P}.solutionOpened`],
  ['checkVulnerablePackages', 'NuGet', 'Check for Vulnerable Packages', 'Buscar paquetes vulnerables', 'shield', `${P}.solutionOpened`],
  ['selectActiveConfiguration', '.NET', 'Select a Configuration...', 'Elegir configuración...', 'settings', `${P}.solutionOpened`],
  ['openCoverageReport', '.NET', 'Open Coverage Report...', 'Abrir informe de cobertura...', ''],
  ['saveSolutionFile', '.NET', 'Create a Solution File', 'Crear un archivo de solución', 'save'],
  ['collectLogs', '.NET', 'Collect Sharp Bench Logs', 'Recopilar registros de Sharp Bench', ''],
  ['manageUserSecrets', '.NET', 'Manage User Secrets', 'Administrar secretos de usuario', 'key'],
  ['revealInProjectDetails', '.NET', 'Reveal in Solution Explorer', 'Mostrar en el Explorador de soluciones', ''],
  ['revealInExplorer', '.NET', 'Reveal in Explorer', 'Mostrar en el Explorador', '', false],
  ['runDesignTimeBuild', '.NET', 'Run Design-Time Build', 'Ejecutar compilación en tiempo de diseño', '', `${P}.solutionOpened`],
  ['runDesignTimeBuildWithBinlog', '.NET', 'Run Design-Time Build with Binary Log', 'Compilación en tiempo de diseño con registro binario', '', `${P}.solutionOpened`],
  ['projectDetails.collapseAll', '.NET', 'Collapse All in Solution Explorer', 'Contraer todo en el Explorador de soluciones', 'collapse-all'],
  ['refresh', '.NET', 'Refresh Solution Explorer', 'Actualizar el Explorador de soluciones', 'refresh'],
  ['openSettings', SHARP, 'Open Settings', 'Abrir ajustes', 'gear'],
];

// key, type, default, English, Spanish, extra
const bool = 'boolean', str = 'string';
const settings = [
  ['dotnet.autoDetect', str, 'on', 'Controls auto detection of dotnet tasks.', 'Controla la detección automática de tareas dotnet.', { enum: ['off', 'on'] }],
  ['dotnet.msbuild.languageService.enabled', bool, true, 'Completion and hover in project files.', 'Autocompletado y ayuda en los archivos de proyecto.'],
  ['dotnet.enablePublishIssuesToProblems', bool, true, 'Show projects that fail to load in the Problems panel.', 'Muestra en Problemas los proyectos que no se pueden cargar.'],
  ['dotnet.build.skipAnalyzersForImplicitBuilds', bool, true, 'Skip analyzers in the build that runs before Run, Debug or Test.', 'Omite los analizadores al compilar antes de ejecutar, depurar o probar.'],
  ['dotnet.build.useMultithreadedMSBuild', bool, false, 'Pass -mt to MSBuild so projects build on threads.', 'Pasa -mt a MSBuild para compilar los proyectos en hilos.'],
  ['dotnet.projectsystem.msbuildBinlogs', str, 'off', 'Capture MSBuild binary logs for builds. Logs can contain sensitive data.', 'Genera registros binarios de MSBuild al compilar. Pueden contener datos sensibles.', { enum: ['off', 'failures', 'always'] }],
  ['dotnet.testWindow.discoverTestsFromSource', bool, true, 'Find tests in C# source files without building.', 'Busca las pruebas en el código fuente sin compilar.'],
  ['dotnet.testWindow.disableBuildOnRun', bool, false, 'Do not build before running tests.', 'No compila antes de ejecutar las pruebas.'],
  ['dotnet.testWindow.skipTargetFrameworkCompatibilityCheck', bool, false, 'Run tests even when the target runtime seems to be missing.', 'Ejecuta las pruebas aunque parezca faltar el runtime de destino.'],
  ['dotnet.testWindow.dotnetPath', str, '', 'Path of a dotnet executable used only for tests.', 'Ruta de un ejecutable dotnet solo para las pruebas.', { scope: 'machine' }],
  ['dotnet.projectSdkPath', str, undefined, 'Path of the dotnet executable that selects the .NET SDK.', 'Ruta del ejecutable dotnet que elige el SDK de .NET.', { scope: 'machine' }],
  ['dotnet.projectRuntimePath', str, undefined, 'Path of a .NET installation used to run your projects.', 'Ruta de una instalación de .NET para ejecutar tus proyectos.', { scope: 'machine' }],
  ['dotnet.suppressSdkInstallView', bool, true, 'Do not open the health check by itself when the SDK is missing.', 'No abre sola la comprobación de estado cuando falta el SDK.'],
  ['dotnet.debug.suppressInvalidDebugTypeWarning', bool, false, 'Do not warn about a DebugType the debugger cannot read.', 'No avisa de un DebugType que el depurador no puede leer.'],
  ['csharp.debug.hotReloadOnSave', bool, true, 'Hot Reload (dotnet watch) applies changes when a file is saved.', 'La recarga activa (dotnet watch) aplica los cambios al guardar.'],
  ['csharp.debug.hotReloadVerbosity', str, 'minimal', 'Detail of the Hot Reload output.', 'Nivel de detalle de la salida de recarga activa.', { enum: ['minimal', 'detailed', 'diagnostic'] }],
  ['sharpbench.testCodeLens', bool, true, 'Show "Run Test" and "Debug Test" above each test.', 'Muestra «Ejecutar prueba» y «Depurar prueba» sobre cada prueba.'],
  ['nuget.includePrereleasePackageVersions', bool, false, 'Include prerelease packages in NuGet operations.', 'Incluye versiones preliminares en las operaciones de NuGet.'],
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
const onBuildable = `${tree} && viewItem =~ /^(Solution|Project)$/`;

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
    ...['buildSolution', 'rebuildSolution', 'cleanSolution', 'restoreSolution', 'publish'].map((c, i) => m(c, onBuildable, `2_build@${i + 1}`)),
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
    m('addNewProject', onSolution, '3_add@1'), m('addExistingProject', onSolution, '3_add@2'),
    m('saveSolutionFile', `${onSolution} && ${P}.generatedSolution`, '3_add@3'),
    m('selectActiveConfiguration', onSolution, '4_config@1'),
    m('revealInExplorer', `${tree} && viewItem =~ /^(Project|Folder|File)$/`, 'navigation@21'),
    m('addNuGetPackage', `${tree} && viewItem == PackageDependenciesFolder`, 'inline@1'),
    m('updateNuGetPackage', `${tree} && viewItem == PackageDependency`, 'inline@1'),
    m('removeNuGetPackage', `${tree} && viewItem == PackageDependency`, 'inline@2'),
  ],
  'editor/title': [m('openSolution', `${P}.activeFileOutsideSolution`, 'navigation@0')],
  'editor/title/run': [m('debug.noDebugFileLaunch', `editorLangId == csharp && ${s}`, 'navigation@0'), m('debug.fileLaunch', `editorLangId == csharp && ${s}`, 'navigation@1')],
  [`${P}.nuget`]: [m('addNuGetPackage', '', '1@1'), m('updateNuGetPackage', '', '1@2'), m('removeNuGetPackage', '', '1@3')],
  [`${P}.projectLaunch`]: [m('debug.projectDebugLaunch', '', '1@1'), m('debug.noDebugProjectLaunch', '', '1@2'), m('debug.stepIntoProjectLaunch', '', '1@3'), m('debug.hotReload', '', '2@1')],
  [`${P}.solutionFileManagement`]: [m('addNewProject', '', '1@1'), m('addExistingProject', '', '1@2'), m('removeProject', '', '1@3')],
};
menus.commandPalette = commands.filter((c) => c[5] !== undefined && c[5] !== '').map((c) => ({ command: `${P}.${c[0]}`, when: c[5] === false ? 'false' : c[5] }));

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
Object.assign(pkg, {
  description: nls('description', 'Solution Explorer, Test Explorer, NuGet and project management for C# on VSCodium.', 'Explorador de soluciones, de pruebas, NuGet y gestión de proyectos C# en VSCodium.'),
  categories: ['Programming Languages', 'Testing', 'Debuggers'],
  icon: 'media/icon.png',
  l10n: './l10n',
  extensionDependencies: ['muhammad-sammy.csharp'],
  extensionKind: ['workspace'],
  capabilities: { untrustedWorkspaces: { supported: false, description: nls('untrusted', 'Building and testing run code from the folder.', 'Compilar y probar ejecutan código de la carpeta.') }, virtualWorkspaces: false },
  activationEvents: ['workspaceContains:**/*.{sln,slnx,csproj}', 'onLanguage:csharp', 'onDebugResolve:dotnet', 'onDebugInitialConfigurations', 'onDebugDynamicConfigurations:dotnet', 'onTaskType:dotnet'],
});
pkg.contributes = {
  commands: commands.map(([id, category, a, b, icon]) => ({ command: `${P}.${id}`, title: nls(`cmd.${id}`, a, b), ...(category ? { category } : {}), ...(icon ? { icon: `$(${icon})` } : {}) })),
  configuration: {
    title: SHARP,
    properties: Object.fromEntries(settings.map(([key, type, def, a, b, extra]) => [key, { type, ...(def === undefined ? {} : { default: def }), markdownDescription: nls(`cfg.${key}`, a, b), ...extra }])),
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
  views: { explorer: [{ id: `${P}.solutionExplorer`, name: nls('view.solution', 'Solution Explorer', 'Explorador de soluciones'), icon: 'media/solution.svg', contextualTitle: SHARP, visibility: 'visible' }] },
  viewsWelcome: [
    { view: `${P}.solutionExplorer`, contents: nls('welcome.empty', 'No .NET solution or project here yet.\n[New Project](command:sharpbench.addNewProject)\n[Open Folder](command:vscode.openFolder)\n[Open Solution](command:sharpbench.openSolution)\n[Check Health](command:sharpbench.checkHealth)', 'Todavía no hay ninguna solución o proyecto .NET.\n[Nuevo proyecto](command:sharpbench.addNewProject)\n[Abrir carpeta](command:vscode.openFolder)\n[Abrir solución](command:sharpbench.openSolution)\n[Comprobar el estado](command:sharpbench.checkHealth)') },
    { view: 'testing', contents: nls('welcome.test', 'No C# tests found. Open a solution with a test project.\n[Open Solution](command:sharpbench.openSolution)', 'No se han encontrado pruebas de C#. Abre una solución con un proyecto de pruebas.\n[Abrir solución](command:sharpbench.openSolution)'), when: `${P}.dotnetDetected` },
    { view: 'explorer', contents: nls('welcome.explorer', 'You can also create a new .NET project.\n[Create .NET Project](command:sharpbench.addNewProject)', 'También puedes crear un proyecto .NET nuevo.\n[Crear proyecto .NET](command:sharpbench.addNewProject)'), when: 'workspaceFolderCount == 0' },
  ],
  submenus: [
    { id: `${P}.projectLaunch`, label: nls('sub.debug', 'Debug', 'Depurar') },
    { id: `${P}.nuget`, label: nls('sub.nuget', 'C# Package Management', 'Administración de paquetes de C#') },
    { id: `${P}.solutionFileManagement`, label: nls('sub.solution', 'Solution File Management', 'Administración de la solución') },
  ],
  menus,
  taskDefinitions: [{ type: 'dotnet', required: ['task'], properties: {
    task: { type: 'string', description: nls('task.task', 'The dotnet command: build, clean, restore, test, publish or watch.', 'El comando dotnet: build, clean, restore, test, publish o watch.') },
    file: { type: 'string', description: nls('task.file', 'Project or solution file.', 'Archivo de proyecto o de solución.') },
  } }],
  languages: [{ id: 'msbuild', aliases: ['MSBuild'], extensions: ['.csproj', '.fsproj', '.vbproj', '.props', '.targets', '.tasks'], filenamePatterns: ['*.csproj.user'], configuration: './syntaxes/msbuild.language.json' }],
  grammars: [{ language: 'msbuild', scopeName: 'text.xml.msbuild', path: './syntaxes/msbuild.tmLanguage.json' }],
  jsonValidation: [
    { fileMatch: ['appsettings.json', 'appsettings.*.json'], url: 'https://json.schemastore.org/appsettings.json' },
    { fileMatch: 'launchSettings.json', url: 'https://json.schemastore.org/launchsettings.json' },
  ],
  debuggers: undefined,
  colors: [{ id: `${P}.solutionIcon`, description: nls('color.solution', 'Color of the solution icon.', 'Color del icono de la solución.'), defaults: { dark: 'charts.blue', light: 'charts.blue', highContrast: 'charts.blue' } }],
};
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
fs.writeFileSync('package.nls.json', JSON.stringify(en, null, 2) + '\n');
fs.writeFileSync('package.nls.es.json', JSON.stringify(es, null, 2) + '\n');
