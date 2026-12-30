# Accounts for every command and setting of C# Dev Kit 11.19.108 (names only, from its public manifest).
# Writes the table in docs/paridad.md; fails if a name is unaccounted for or our manifest lacks a promised one.
import json, sys
COMMANDS = """openSolution openSolutionFromEditorTitle openSolutionFromEditorContext openWorkspaceModeFromEditorTitle
openWorkspaceModeFromEditorContext resolveDegradedEditor showFailedProjectInDoctor addNewProject addNewProjectFromNewFileMenu
addNewProjectToFolder addNewFile addNewFileFromNewFileMenu addNewFileToFolder addProjectReference removeProjectReference
showEntitlementsStatus addExistingProject removeProject addProjectToSolutionFromExplorer addLinkedFile buildSolution
rebuildSolution cleanSolution copilotUpgradeCSharpCode restoreSolution signIntoVsAccount debug.hotReload
debug.showHotReloadPanel debug.projectDebugLaunch debug.noDebugProjectLaunch debug.stepIntoProjectLaunch debug.fileLaunch
debug.noDebugFileLaunch debug.debugProperties debug.selectStartupProject debug.selectLaunchTargetFramework
debug.selectLaunchConfiguration checkHealth checkDotnetRequirements addNuGetPackage updateNuGetPackage removeNuGetPackage
askCopilotToFixVulnerabilities selectActiveConfiguration openCoverageReport saveSolutionFile collectLogs manageUserSecrets
revealInProjectDetails revealInExplorer publish buildFolder rebuildFolder cleanFolder publishFolder restoreFolder
captureServerDump runDesignTimeBuild runDesignTimeBuildWithBinlog forceGarbageCollection cancelBuild
projectDetails.collapseAll newSolutionFolder renameSolutionFolder removeSolutionFolder""".split()
SETTINGS = """dotnet.autoDetect dotnet.msbuild.languageService.enabled dotnet.enablePublishIssuesToProblems dotnet.build.useBuildX
dotnet.build.skipAnalyzersForImplicitBuilds dotnet.build.useMultithreadedMSBuild dotnet.projectsystem.cacheInProjectFolder
dotnet.projectsystem.msbuildBinlogs dotnet.testWindow.discoverTestsFromSource dotnet.testWindow.disableBuildOnRun
dotnet.testWindow.skipTargetFrameworkCompatibilityCheck dotnet.testWindow.dotnetPath dotnet.projectSdkPath
dotnet.projectRuntimePath dotnet.workingWithTestSignedSdk dotnet.suppressSdkInstallView csharp.experimental.debug.hotReload
dotnet.debug.suppressInvalidDebugTypeWarning csharp.debug.hotReloadOnSave csharp.debug.hotReloadVerbosity
nuget.includePrereleasePackageVersions csharp.debug.debugConsoleVerbosity csdevkit.otel.enabled csdevkit.otel.endpoint
dotnet.copilot.enableDotnetSkills dotnet.copilot.enableSkillSurvey dotnet.projectsystem.generateResxDesignerFiles
csdevkit.diagnosticLogLevel""".split()

MICROSOFT = 'Necesita un servicio, cuenta o licencia de Microsoft.'
COPILOT = 'Es una función de GitHub Copilot.'
OWN_SERVER = 'Actúa sobre el proceso servidor propio de C# Dev Kit, que aquí no existe.'
MISSING = {
    'showEntitlementsStatus': MICROSOFT, 'signIntoVsAccount': MICROSOFT, 'copilotUpgradeCSharpCode': COPILOT,
    'askCopilotToFixVulnerabilities': COPILOT, 'captureServerDump': OWN_SERVER, 'forceGarbageCollection': OWN_SERVER,
    'dotnet.build.useBuildX': 'BuildX es el motor de compilación cerrado de Dev Kit. Se compila con `dotnet build`.',
    'dotnet.projectsystem.cacheInProjectFolder': 'No se generan archivos `.lscache`.',
    'dotnet.workingWithTestSignedSdk': 'Solo afecta al sistema de proyectos cerrado en macOS.',
    'csharp.experimental.debug.hotReload': 'netcoredbg no aplica cambios durante la depuración.',
    'csharp.debug.debugConsoleVerbosity': 'netcoredbg no permite elegir el detalle de la consola de depuración.',
    'csdevkit.otel.enabled': 'No hay telemetría que exportar: la extensión no recoge ninguna.',
    'csdevkit.otel.endpoint': 'No hay telemetría que exportar: la extensión no recoge ninguna.',
    'dotnet.copilot.enableDotnetSkills': COPILOT, 'dotnet.copilot.enableSkillSurvey': COPILOT,
    'dotnet.projectsystem.generateResxDesignerFiles': 'No se generan archivos `.Designer.cs`: lo hace el sistema de proyectos cerrado.',
    'csdevkit.diagnosticLogLevel': 'No hay archivos `.svclog`. El nivel de la salida de Sharp Bench se elige en el panel Salida.',
}
SAME_AS = {
    'openSolutionFromEditorTitle': 'openSolution', 'openSolutionFromEditorContext': 'openSolution',
    'openWorkspaceModeFromEditorTitle': 'openWorkspaceMode', 'openWorkspaceModeFromEditorContext': 'openWorkspaceMode',
}
DIFFERENT = {
    'debug.hotReload': 'Usa `dotnet watch`, sin depurador.', 'showFailedProjectInDoctor': 'Abre la comprobación de estado propia.',
    'resolveDegradedEditor': 'Recarga la solución y abre la comprobación de estado.', 'captureServerDump': '',
    'checkHealth': 'Página de estado propia, más sencilla que C# Doctor.',
}
pkg = json.load(open('package.json'))
ours = {c['command'] for c in pkg['contributes']['commands']}
ours_settings = set(pkg['contributes']['configuration']['properties'])
rows, bad, have_c, have_s = [], [], 0, 0
for name in COMMANDS:
    target = SAME_AS.get(name, name)
    if f'sharpbench.{target}' in ours and name not in MISSING:
        have_c += 1
        rows.append(f'| `csdevkit.{name}` | `sharpbench.{target}` | {DIFFERENT.get(name, "")} |')
    elif name in MISSING:
        rows.append(f'| `csdevkit.{name}` | — | {MISSING[name]} |')
    else:
        bad.append(name)
settings = []
for name in SETTINGS:
    if name in ours_settings and name not in MISSING:
        have_s += 1
        settings.append(f'| `{name}` | Sí | |')
    elif name in MISSING:
        settings.append(f'| `{name}` | No | {MISSING[name]} |')
    else:
        bad.append(name)
if bad:
    sys.exit('unaccounted: ' + ', '.join(bad))
spanish = '\n'.join([
    '# Paridad con C# Dev Kit 11.19.108', '',
    f'Comandos: {have_c} de {len(COMMANDS)}. Ajustes: {have_s} de {len(SETTINGS)}. El resto, abajo con su motivo.', '',
    'Este archivo lo genera `python3 scripts/parity.py`.', '', '## Comandos', '',
    '| C# Dev Kit | Sharp Bench | Nota |', '|---|---|---|', *rows, '', '## Ajustes', '',
    '| Ajuste | ¿Está? | Motivo |', '|---|---|---|', *settings, '', '## Lo demás', '',
    '| Función | Estado |', '|---|---|',
    '| Habilidades de Copilot Chat y servidor MCP de NuGet | No: son para Copilot. |',
    '| IntelliTrace, Live Unit Testing, perfiladores | No: C# Dev Kit o Visual Studio con licencia; no hay equivalente abierto incluido. |',
    '| Mayús+F5 para detener la depuración | Ya lo trae el editor. |',
    '| Vista de bienvenida del Explorador de pruebas | Sí, dentro de la vista Pruebas. |', ''])
open('docs/paridad.md', 'w').write(spanish)

# The same document in English: every Spanish phrase, longest first so none is cut in half.
ENGLISH = {
    MICROSOFT: 'Needs a Microsoft service, account or licence.', COPILOT: 'It is a GitHub Copilot feature.',
    OWN_SERVER: "Acts on C# Dev Kit's own server process, which does not exist here.",
    MISSING['dotnet.build.useBuildX']: "BuildX is Dev Kit's closed build engine. Builds use `dotnet build`.",
    MISSING['dotnet.projectsystem.cacheInProjectFolder']: 'No `.lscache` files are generated.',
    MISSING['dotnet.workingWithTestSignedSdk']: 'Only affects the closed project system on macOS.',
    MISSING['csharp.experimental.debug.hotReload']: 'netcoredbg cannot apply changes while debugging.',
    MISSING['csharp.debug.debugConsoleVerbosity']: 'netcoredbg has no setting for the detail of the debug console.',
    MISSING['csdevkit.otel.enabled']: 'There is no telemetry to export: the extension collects none.',
    MISSING['dotnet.projectsystem.generateResxDesignerFiles']: 'No `.Designer.cs` files are generated: the closed project system does that.',
    MISSING['csdevkit.diagnosticLogLevel']: "There are no `.svclog` files. The level of the Sharp Bench output is chosen in the Output panel.",
    DIFFERENT['debug.hotReload']: 'Uses `dotnet watch`, without the debugger.',
    DIFFERENT['showFailedProjectInDoctor']: "Opens the extension's own health check.",
    DIFFERENT['resolveDegradedEditor']: 'Reloads the solution and opens the health check.',
    DIFFERENT['checkHealth']: 'Own status page, simpler than C# Doctor.',
    '# Paridad con C# Dev Kit': '# Parity with C# Dev Kit',
    f'Comandos: {have_c} de {len(COMMANDS)}. Ajustes: {have_s} de {len(SETTINGS)}. El resto, abajo con su motivo.':
        f'Commands: {have_c} of {len(COMMANDS)}. Settings: {have_s} of {len(SETTINGS)}. The rest, with its reason, below.',
    'Este archivo lo genera': 'Generated by', '## Comandos': '## Commands', '| Nota |': '| Note |', '## Ajustes': '## Settings',
    '| Ajuste | ¿Está? | Motivo |': '| Setting | Present | Reason |', '| Sí | |': '| Yes | |', '| No | ': '| No | ',
    '## Lo demás': '## Everything else', '| Función | Estado |': '| Feature | State |',
    '| Habilidades de Copilot Chat y servidor MCP de NuGet | No: son para Copilot. |': '| Copilot Chat skills and NuGet MCP server | No: they are for Copilot. |',
    '| IntelliTrace, Live Unit Testing, perfiladores | No: C# Dev Kit o Visual Studio con licencia; no hay equivalente abierto incluido. |':
        '| IntelliTrace, Live Unit Testing, profilers | No: licensed C# Dev Kit or Visual Studio; no open equivalent included. |',
    '| Mayús+F5 para detener la depuración | Ya lo trae el editor. |': '| Shift+F5 to stop debugging | Built into the editor. |',
    '| Vista de bienvenida del Explorador de pruebas | Sí, dentro de la vista Pruebas. |': '| Test Explorer welcome view | Yes, inside the Testing view. |',
}
english = spanish
for es in sorted(ENGLISH, key=len, reverse=True):
    english = english.replace(es, ENGLISH[es])
open('docs/parity.md', 'w').write(english)
print(f'{have_c}/{len(COMMANDS)} commands, {have_s}/{len(SETTINGS)} settings, rest explained')
