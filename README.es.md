<div align="center">

<img src="media/icon.png" alt="Sharp Bench" width="96">

# Sharp Bench

**El flujo de trabajo de proyectos C# de C# Dev Kit, hecho solo con herramientas abiertas, para cualquier editor que ejecute extensiones de VS Code.**

Detalles del proyecto · Edición de soluciones · Pruebas · Depuración · NuGet · 14 idiomas

[English](README.md) · **Español**

</div>

![Una solución abierta en la vista Detalles del proyecto de C#](docs/screenshots/tree.png)

## Índice

- [Qué es](#qué-es)
- [Por qué funciona en cualquier editor](#por-qué-funciona-en-cualquier-editor)
- [Requisitos](#requisitos)
- [Instalación](#instalación)
- [Primeros pasos](#primeros-pasos)
- [Funciones](#funciones)
- [Atajos de teclado](#atajos-de-teclado)
- [Ajustes](#ajustes)
- [Idiomas](#idiomas)
- [Comparación con C# Dev Kit](#comparación-con-c-dev-kit)
- [Limitaciones](#limitaciones)
- [Si algo falla](#si-algo-falla)
- [Privacidad y seguridad](#privacidad-y-seguridad)
- [Cómo funciona](#cómo-funciona)
- [Desarrollo](#desarrollo)
- [Licencia](#licencia)

## Qué es

Sharp Bench añade a tu editor lo necesario para trabajar con una solución .NET sin abrir un IDE: una vista de la solución y sus proyectos, un explorador de pruebas, depuración con una tecla, gestión de paquetes NuGet y las operaciones diarias sobre proyectos y referencias.

Es una implementación propia, escrita desde cero. No contiene código, iconos ni binarios de Microsoft. No pide cuenta, inicio de sesión ni suscripción.

No sustituye a la extensión del lenguaje C#. Se apoya en una, que aporta IntelliSense (Roslyn) y el motor de depuración.

## Por qué funciona en cualquier editor

La licencia de C# Dev Kit solo permite usarlo en los editores de Microsoft. Sharp Bench tiene licencia MIT y usa únicamente la API pública de extensiones y la línea de comandos `dotnet`, así que nada la ata a un editor.

| Tu editor | Extensión de C# que usa | Estado |
|---|---|---|
| Visual Studio Code | [`muhammad-sammy.csharp`](https://open-vsx.org/extension/muhammad-sammy/csharp), instalada desde su `.vsix` | Probado con la batería de extremo a extremo |
| Visual Studio Code | [`ms-dotnettools.csharp`](https://marketplace.visualstudio.com/items?itemName=ms-dotnettools.csharp) | Compatible; la batería no la cubre |
| Compilaciones abiertas y derivados que instalan desde Open VSX | [`muhammad-sammy.csharp`](https://open-vsx.org/extension/muhammad-sammy/csharp) | Probado con la batería en una compilación abierta |
| Cualquier otro anfitrión de la API de extensiones de VS Code (1.106 o posterior) | Una de las dos | Debería funcionar; no probado |

El mismo archivo `.vsix` sirve en todos. No hay variantes: al arrancar, la extensión busca la extensión de C# que esté instalada. Si no hay ninguna, ofrece instalar la que corresponde a tu editor.

«Probado» significa el `.vsix` empaquetado, manejado desde la interfaz de la versión web del editor en Linux. No se han probado las ventanas de escritorio en Windows ni macOS.

## Requisitos

- Un editor compatible con extensiones de VS Code, versión 1.106 o posterior.
- El [SDK de .NET](https://dotnet.microsoft.com/download). `dotnet --version` debe responder. Probado con el SDK 10; los anteriores no se han probado, y los archivos `.slnx` necesitan el 9.0.200 o posterior.
- Una extensión de C# (mira la tabla anterior).
- Para compilar el paquete: Node.js 22 o posterior.

## Instalación

### 1. Compila el paquete

```bash
npm ci
```

```bash
npm run package
```

Se crea `dist/sharp-bench-<versión>.vsix`.

### 2. Instálalo

Cualquiera de estas formas, en el editor que uses:

- **Desde la interfaz:** abre la vista Extensiones, abre su menú «…», elige **Instalar desde VSIX…** y selecciona el archivo.
- **Desde la terminal:** ejecuta el comando de tu editor con `--install-extension dist/sharp-bench-<versión>.vsix`. En Visual Studio Code el comando es `code`.
- **Carpetas remotas** (WSL, SSH, contenedores): conéctate primero e instala desde la vista Extensiones de esa ventana, para que la extensión se ejecute donde está tu código.

El paquete incluye [`muhammad-sammy.csharp`](https://open-vsx.org/extension/muhammad-sammy/csharp) en su lista de extensiones asociadas, así que un editor que instale desde Open VSX puede instalarla junto con Sharp Bench. Si prefieres otra extensión de C#, puedes deshabilitar o desinstalar esa.

No actives Sharp Bench y C# Dev Kit en la misma ventana: los dos gestionan la misma solución.

## Primeros pasos

1. **Abre una carpeta** con un `.sln`, `.slnx` o `.slnf`, o solo con proyectos `.csproj`. Acepta la confianza del área de trabajo: compilar y probar ejecutan código de la carpeta.
2. La vista **Detalles del proyecto de C#** aparece en la barra lateral del Explorador. Si hay varias soluciones, se abre una y puedes cambiar desde el menú «…».
3. Los paquetes NuGet se **restauran** solos la primera vez.
4. Abre un archivo C# y pulsa **F5**. Elige «.NET 5+ and .NET Core» si lo pide y después el proyecto de inicio. No hace falta `launch.json`.
5. Abre la vista **Pruebas**. Aparecen las pruebas xUnit, NUnit y MSTest, y cada una tiene **Ejecutar prueba | Depurar prueba** encima en el código.

## Funciones

### Solución y proyectos

- Árbol de la solución: carpetas de solución, proyectos, carpetas, archivos anidados y dependencias (paquetes, proyectos, marcos).
- Crear, abrir y cambiar de solución, o trabajar con todos los proyectos de una carpeta sin ninguna.
- **Carpetas de solución:** crearlas, renombrarlas y quitarlas, compilar una o añadir proyectos dentro.
- Proyectos y archivos nuevos desde tus plantillas de `dotnet new`. Añadir proyectos existentes, referencias y archivos vinculados.
- Quitar algo de una solución nunca borra archivos.

### Compilar, ejecutar y depurar

- Compilar, recompilar, limpiar y restaurar la solución, una carpeta de solución o un proyecto, con los errores en el panel Problemas. Se puede cancelar.
- Publicar un proyecto de aplicación.
- Proyecto de inicio, perfiles de `launchSettings.json`, plataforma de destino y configuración.
- Iniciar con o sin depurador, entrar paso a paso en una instancia nueva y F5 sin archivo de configuración.
- Recarga activa mediante `dotnet watch`.
- Tarea de tipo `dotnet` para `tasks.json`.

### Pruebas

- Descubrimiento desde el código, sin compilar. La vista de pruebas sigue los archivos guardados; los enlaces sobre el código siguen lo que escribes.
- Ejecutar o depurar una prueba, una clase, un proyecto o todo, desde la vista Pruebas o desde el código.
- Mensajes de fallo con archivo y línea.
- Cobertura de código con `coverlet.collector`.

![Resultados de pruebas en el editor y en la vista Pruebas](docs/screenshots/tests.png)

### NuGet

- Buscar en tus orígenes configurados, instalar, actualizar y quitar paquetes.
- Los paquetes con vulnerabilidades conocidas se marcan en el árbol.
- Versiones preliminares, si las activas.

### Archivos de proyecto

- Resaltado, autocompletado y ayuda al pasar en `.csproj`, `.props` y `.targets`, incluidos nombres y versiones de paquetes.
- Esquemas para `appsettings.json` y `launchSettings.json`.
- Anidamiento de `.resx`, `.settings` y `.csproj.user`.

### Diagnóstico

- **C#: Comprobar el estado** informa del SDK, los runtimes, la extensión de C#, el depurador, cada proyecto y los orígenes de NuGet.
- Compilación en tiempo de diseño, con o sin registro binario.
- Recoger los registros en un archivo.

## Atajos de teclado

| Tecla | Dónde | Acción |
|---|---|---|
| `F5` | Un archivo C# | Depurar |
| `Mayús+F5` | Depurando | Detener |
| `Supr` (`⌘⌫` en macOS) | Un proyecto, carpeta de solución, paquete o referencia del árbol | Quitarlo (pregunta antes) |
| `F2` (`Intro` en macOS) | Una carpeta de solución del árbol | Cambiarle el nombre |

Las acciones principales están también en la paleta de comandos, y las de cada elemento, en su menú del botón derecho.

## Ajustes

Los nombres de los ajustes son los de C# Dev Kit, así que un `settings.json` existente sigue funcionando.

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| `dotnet.autoDetect` | `on` | Ofrece las tareas `dotnet` automáticamente. |
| `dotnet.msbuild.languageService.enabled` | `true` | Autocompletado y ayuda en los archivos de proyecto. |
| `dotnet.enablePublishIssuesToProblems` | `true` | Muestra en Problemas los proyectos que no cargan. |
| `dotnet.build.skipAnalyzersForImplicitBuilds` | `true` | Compilaciones más rápidas antes de ejecutar, depurar y probar. |
| `dotnet.build.useMultithreadedMSBuild` | `false` | Pasa `-mt` a MSBuild. |
| `dotnet.projectsystem.msbuildBinlogs` | `off` | Registros binarios: `off`, `failures` o `always`. |
| `dotnet.testWindow.discoverTestsFromSource` | `true` | Lista las pruebas sin compilar. |
| `dotnet.testWindow.disableBuildOnRun` | `false` | No compila antes de ejecutar las pruebas. |
| `dotnet.testWindow.skipTargetFrameworkCompatibilityCheck` | `false` | Ejecuta las pruebas aunque parezca faltar un runtime. |
| `dotnet.testWindow.dotnetPath` | | Un `dotnet` usado solo para las pruebas. |
| `dotnet.projectSdkPath` | | El `dotnet` que elige el SDK. |
| `dotnet.projectRuntimePath` | | Una instalación de .NET para ejecutar tus proyectos. |
| `dotnet.suppressSdkInstallView` | `true` | No abre sola la comprobación de estado. |
| `dotnet.debug.suppressInvalidDebugTypeWarning` | `false` | Silencia el aviso de `DebugType`. |
| `csharp.debug.hotReloadOnSave` | `true` | La recarga activa aplica los cambios al guardar. |
| `csharp.debug.hotReloadVerbosity` | `minimal` | Detalle de la salida de recarga activa. |
| `nuget.includePrereleasePackageVersions` | `false` | Incluye versiones preliminares. |
| `sharpbench.testCodeLens` | `true` | Muestra Ejecutar y Depurar sobre cada prueba. |

## Idiomas

La interfaz sigue el idioma de tu editor. Comandos, menús, ajustes, vistas y mensajes están en:

English · Čeština · Deutsch · Español · Français · Italiano · 日本語 · 한국어 · Polski · Português (Brasil) · Русский · Türkçe · 简体中文 · 繁體中文

Para cambiarlo, instala el paquete de idioma que quieras y ejecuta **Configurar idioma de pantalla**.

Ningún hablante nativo ha revisado las traducciones. Las correcciones son bienvenidas: cada idioma es un archivo de [`i18n/`](i18n), de texto en inglés a traducción. Tras editarlo, ejecuta `node scripts/gen-manifest.mjs`.

Los mensajes que vienen de `dotnet` o del compilador siguen el idioma del SDK.

## Comparación con C# Dev Kit

Medido contra el manifiesto público de C# Dev Kit 11.19.108: están **59 de sus 65 comandos** y **17 de sus 28 ajustes**. Los seis comandos que faltan necesitan una cuenta o licencia de Microsoft, GitHub Copilot o el proceso servidor propio de C# Dev Kit. La tabla completa, con el motivo de cada ausencia, está en [docs/paridad.md](docs/paridad.md).

Además de lo que falta, esto se comporta distinto:

- **La recarga activa funciona sin depurador** (`dotnet watch`). Si la pides mientras depuras, ofrece detener primero.
- **Con la extensión de C# abierta el depurador es netcoredbg**, que no tiene Editar y continuar ni evalúa algunas expresiones complejas.
- **Se compila con `dotnet build`**, no con BuildX.
- **Publicar publica un proyecto de aplicación** y pregunta cuál, no la solución entera.

## Limitaciones

- Los casos de una prueba `[Theory]` o `[TestCase]` aparecen como **una sola prueba**, que falla si falla cualquiera.
- Las pruebas que el código no muestra (heredadas o generadas) aparecen después de ejecutarlas.
- En un fixture NUnit con argumentos, ejecutar una prueba ejecuta el fixture entero y las clases cuyo nombre empiece igual.
- Los proyectos que usan solo Microsoft.Testing.Platform (sin VSTest) pueden no ejecutarse desde la vista Pruebas.
- **No probado:** .NET Framework 4.x y los editores de escritorio en Windows y macOS.

## Si algo falla

| Síntoma | Qué hacer |
|---|---|
| La vista está vacía | Abre la carpeta que contiene la solución o ejecuta **.NET: Cambiar de solución**. |
| «No se encuentra el SDK de .NET» | Instala el SDK o define `dotnet.projectSdkPath`. |
| No hay IntelliSense ni depurador | Instala una extensión de C# y abre un archivo C# para que descargue su depurador. |
| Un proyecto muestra un icono de error | Pasa el ratón por encima, despliégalo o mira el panel Problemas para leer el motivo. |
| No aparecen las pruebas | Comprueba que el proyecto referencia un marco de pruebas y que la solución lo contiene. |
| La cobertura sale vacía | Añade el paquete `coverlet.collector` al proyecto de pruebas. |

Si no basta, ejecuta **C#: Comprobar el estado**, lee el canal de salida **Sharp Bench** o ejecuta **.NET: Recopilar registros de Sharp Bench**. Lee ese archivo antes de compartirlo: contiene rutas de tu equipo.

## Privacidad y seguridad

- **Sin telemetría.** La extensión no envía nada. La búsqueda de NuGet y la revisión de vulnerabilidades consultan los orígenes que tengas configurados.
- **Solo carpetas de confianza.** No se activa en un área de trabajo que no sea de confianza, porque compilar ejecuta código de la carpeta.
- **Tus archivos están a salvo.** Ningún comando borra un archivo de código. Las soluciones se editan con `dotnet`, salvo las carpetas de solución, que `dotnet` no sabe editar; las pruebas comparan esos cambios con `dotnet sln list`.

## Cómo funciona

| Necesidad | La aporta |
|---|---|
| IntelliSense, refactorizaciones | La extensión de C# que tengas instalada (Roslyn) |
| Depuración | Su motor de depuración, mediante la configuración `coreclr` |
| Modelo de proyecto | `dotnet msbuild -getProperty -getItem` |
| Cambios en solución y proyectos | `dotnet sln`, `dotnet add`, `dotnet remove`, `dotnet new` |
| Pruebas | `dotnet test` con resultados TRX y cobertura Cobertura |
| Interfaz | La API de extensiones de VS Code: vista de árbol, API de pruebas, tareas |

## Desarrollo

```bash
npm test
```

```bash
node --test --import tsx verify/check-edits.ts
```

El primero ejecuta las pruebas unitarias. El segundo hace cambios aleatorios en soluciones con el `dotnet` real y comprueba que no desaparece ningún archivo de código.

La batería de extremo a extremo maneja la versión web de un editor, sin ventana, con un navegador sin interfaz. Pon el servidor de la compilación abierta (`*-reh-web-linux-x64`) en `.editor-test/server`, instala la extensión de C# y el navegador (`npx playwright install chromium`) y ejecuta:

```bash
npm run test:e2e
```

Para ejecutarla contra Visual Studio Code, pon su servidor web en `.editor-test/vscode` y define `EDITOR_UNDER_TEST=vscode`. Cada uno usa sus propias carpetas de datos, así que tu editor no se toca.

Los iconos se generan con `node scripts/icons.mjs`, el manifiesto y las traducciones con `node scripts/gen-manifest.mjs`, y la tabla de paridad con `python3 scripts/parity.py`.

## Licencia

[MIT](LICENSE). Las licencias de los paquetes incluidos están en [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

C# Dev Kit, Visual Studio y Visual Studio Code son productos de Microsoft. Este proyecto no está afiliado a Microsoft.
