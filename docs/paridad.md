# Paridad con C# Dev Kit 11.19.108

Comandos: 59 de 65. Ajustes: 17 de 28. El resto, abajo con su motivo.

Este archivo lo genera `python3 scripts/parity.py`.

## Comandos

| C# Dev Kit | Sharp Bench | Nota |
|---|---|---|
| `csdevkit.openSolution` | `sharpbench.openSolution` |  |
| `csdevkit.openSolutionFromEditorTitle` | `sharpbench.openSolution` |  |
| `csdevkit.openSolutionFromEditorContext` | `sharpbench.openSolution` |  |
| `csdevkit.openWorkspaceModeFromEditorTitle` | `sharpbench.openWorkspaceMode` |  |
| `csdevkit.openWorkspaceModeFromEditorContext` | `sharpbench.openWorkspaceMode` |  |
| `csdevkit.resolveDegradedEditor` | `sharpbench.resolveDegradedEditor` | Recarga la solución y abre la comprobación de estado. |
| `csdevkit.showFailedProjectInDoctor` | `sharpbench.showFailedProjectInDoctor` | Abre la comprobación de estado propia. |
| `csdevkit.addNewProject` | `sharpbench.addNewProject` |  |
| `csdevkit.addNewProjectFromNewFileMenu` | `sharpbench.addNewProjectFromNewFileMenu` |  |
| `csdevkit.addNewProjectToFolder` | `sharpbench.addNewProjectToFolder` |  |
| `csdevkit.addNewFile` | `sharpbench.addNewFile` |  |
| `csdevkit.addNewFileFromNewFileMenu` | `sharpbench.addNewFileFromNewFileMenu` |  |
| `csdevkit.addNewFileToFolder` | `sharpbench.addNewFileToFolder` |  |
| `csdevkit.addProjectReference` | `sharpbench.addProjectReference` |  |
| `csdevkit.removeProjectReference` | `sharpbench.removeProjectReference` |  |
| `csdevkit.showEntitlementsStatus` | — | Necesita un servicio, cuenta o licencia de Microsoft. |
| `csdevkit.addExistingProject` | `sharpbench.addExistingProject` |  |
| `csdevkit.removeProject` | `sharpbench.removeProject` |  |
| `csdevkit.addProjectToSolutionFromExplorer` | `sharpbench.addProjectToSolutionFromExplorer` |  |
| `csdevkit.addLinkedFile` | `sharpbench.addLinkedFile` |  |
| `csdevkit.buildSolution` | `sharpbench.buildSolution` |  |
| `csdevkit.rebuildSolution` | `sharpbench.rebuildSolution` |  |
| `csdevkit.cleanSolution` | `sharpbench.cleanSolution` |  |
| `csdevkit.copilotUpgradeCSharpCode` | — | Es una función de GitHub Copilot. |
| `csdevkit.restoreSolution` | `sharpbench.restoreSolution` |  |
| `csdevkit.signIntoVsAccount` | — | Necesita un servicio, cuenta o licencia de Microsoft. |
| `csdevkit.debug.hotReload` | `sharpbench.debug.hotReload` | Usa `dotnet watch`, sin depurador. |
| `csdevkit.debug.showHotReloadPanel` | `sharpbench.debug.showHotReloadPanel` |  |
| `csdevkit.debug.projectDebugLaunch` | `sharpbench.debug.projectDebugLaunch` |  |
| `csdevkit.debug.noDebugProjectLaunch` | `sharpbench.debug.noDebugProjectLaunch` |  |
| `csdevkit.debug.stepIntoProjectLaunch` | `sharpbench.debug.stepIntoProjectLaunch` |  |
| `csdevkit.debug.fileLaunch` | `sharpbench.debug.fileLaunch` |  |
| `csdevkit.debug.noDebugFileLaunch` | `sharpbench.debug.noDebugFileLaunch` |  |
| `csdevkit.debug.debugProperties` | `sharpbench.debug.debugProperties` |  |
| `csdevkit.debug.selectStartupProject` | `sharpbench.debug.selectStartupProject` |  |
| `csdevkit.debug.selectLaunchTargetFramework` | `sharpbench.debug.selectLaunchTargetFramework` |  |
| `csdevkit.debug.selectLaunchConfiguration` | `sharpbench.debug.selectLaunchConfiguration` |  |
| `csdevkit.checkHealth` | `sharpbench.checkHealth` | Página de estado propia, más sencilla que C# Doctor. |
| `csdevkit.checkDotnetRequirements` | `sharpbench.checkDotnetRequirements` |  |
| `csdevkit.addNuGetPackage` | `sharpbench.addNuGetPackage` |  |
| `csdevkit.updateNuGetPackage` | `sharpbench.updateNuGetPackage` |  |
| `csdevkit.removeNuGetPackage` | `sharpbench.removeNuGetPackage` |  |
| `csdevkit.askCopilotToFixVulnerabilities` | — | Es una función de GitHub Copilot. |
| `csdevkit.selectActiveConfiguration` | `sharpbench.selectActiveConfiguration` |  |
| `csdevkit.openCoverageReport` | `sharpbench.openCoverageReport` |  |
| `csdevkit.saveSolutionFile` | `sharpbench.saveSolutionFile` |  |
| `csdevkit.collectLogs` | `sharpbench.collectLogs` |  |
| `csdevkit.manageUserSecrets` | `sharpbench.manageUserSecrets` |  |
| `csdevkit.revealInProjectDetails` | `sharpbench.revealInProjectDetails` |  |
| `csdevkit.revealInExplorer` | `sharpbench.revealInExplorer` |  |
| `csdevkit.publish` | `sharpbench.publish` |  |
| `csdevkit.buildFolder` | `sharpbench.buildFolder` |  |
| `csdevkit.rebuildFolder` | `sharpbench.rebuildFolder` |  |
| `csdevkit.cleanFolder` | `sharpbench.cleanFolder` |  |
| `csdevkit.publishFolder` | `sharpbench.publishFolder` |  |
| `csdevkit.restoreFolder` | `sharpbench.restoreFolder` |  |
| `csdevkit.captureServerDump` | — | Actúa sobre el proceso servidor propio de C# Dev Kit, que aquí no existe. |
| `csdevkit.runDesignTimeBuild` | `sharpbench.runDesignTimeBuild` |  |
| `csdevkit.runDesignTimeBuildWithBinlog` | `sharpbench.runDesignTimeBuildWithBinlog` |  |
| `csdevkit.forceGarbageCollection` | — | Actúa sobre el proceso servidor propio de C# Dev Kit, que aquí no existe. |
| `csdevkit.cancelBuild` | `sharpbench.cancelBuild` |  |
| `csdevkit.projectDetails.collapseAll` | `sharpbench.projectDetails.collapseAll` |  |
| `csdevkit.newSolutionFolder` | `sharpbench.newSolutionFolder` |  |
| `csdevkit.renameSolutionFolder` | `sharpbench.renameSolutionFolder` |  |
| `csdevkit.removeSolutionFolder` | `sharpbench.removeSolutionFolder` |  |

## Ajustes

| Ajuste | ¿Está? | Motivo |
|---|---|---|
| `dotnet.autoDetect` | Sí | |
| `dotnet.msbuild.languageService.enabled` | Sí | |
| `dotnet.enablePublishIssuesToProblems` | Sí | |
| `dotnet.build.useBuildX` | No | BuildX es el motor de compilación cerrado de Dev Kit. Se compila con `dotnet build`. |
| `dotnet.build.skipAnalyzersForImplicitBuilds` | Sí | |
| `dotnet.build.useMultithreadedMSBuild` | Sí | |
| `dotnet.projectsystem.cacheInProjectFolder` | No | No se generan archivos `.lscache`. |
| `dotnet.projectsystem.msbuildBinlogs` | Sí | |
| `dotnet.testWindow.discoverTestsFromSource` | Sí | |
| `dotnet.testWindow.disableBuildOnRun` | Sí | |
| `dotnet.testWindow.skipTargetFrameworkCompatibilityCheck` | Sí | |
| `dotnet.testWindow.dotnetPath` | Sí | |
| `dotnet.projectSdkPath` | Sí | |
| `dotnet.projectRuntimePath` | Sí | |
| `dotnet.workingWithTestSignedSdk` | No | Solo afecta al sistema de proyectos cerrado en macOS. |
| `dotnet.suppressSdkInstallView` | Sí | |
| `csharp.experimental.debug.hotReload` | No | netcoredbg no aplica cambios durante la depuración. |
| `dotnet.debug.suppressInvalidDebugTypeWarning` | Sí | |
| `csharp.debug.hotReloadOnSave` | Sí | |
| `csharp.debug.hotReloadVerbosity` | Sí | |
| `nuget.includePrereleasePackageVersions` | Sí | |
| `csharp.debug.debugConsoleVerbosity` | No | netcoredbg no permite elegir el detalle de la consola de depuración. |
| `csdevkit.otel.enabled` | No | No hay telemetría que exportar: la extensión no recoge ninguna. |
| `csdevkit.otel.endpoint` | No | No hay telemetría que exportar: la extensión no recoge ninguna. |
| `dotnet.copilot.enableDotnetSkills` | No | Es una función de GitHub Copilot. |
| `dotnet.copilot.enableSkillSurvey` | No | Es una función de GitHub Copilot. |
| `dotnet.projectsystem.generateResxDesignerFiles` | No | No se generan archivos `.Designer.cs`: lo hace el sistema de proyectos cerrado. |
| `csdevkit.diagnosticLogLevel` | No | No hay archivos `.svclog`. El nivel de la salida de Sharp Bench se elige en el panel Salida. |

## Lo demás

| Función | Estado |
|---|---|
| Habilidades de Copilot Chat y servidor MCP de NuGet | No: son para Copilot. |
| IntelliTrace, Live Unit Testing, perfiladores | No: C# Dev Kit o Visual Studio con licencia; no hay equivalente abierto incluido. |
| Mayús+F5 para detener la depuración | Ya lo trae el editor. |
| Vista de bienvenida del Explorador de pruebas | Sí, dentro de la vista Pruebas. |
