# Sharp Bench

[English](README.md) · **Español**

Explorador de soluciones, explorador de pruebas, NuGet y gestión de proyectos C# para **VSCodium**, con las funciones de C# Dev Kit que se pueden reproducir de forma libre.

Es una implementación propia. No contiene código, iconos ni binarios de Microsoft. El lenguaje (Roslyn) y el depurador (netcoredbg) vienen de la extensión abierta [`muhammad-sammy.csharp`](https://open-vsx.org/extension/muhammad-sammy/csharp), que se instala sola como dependencia.

![Árbol de la solución](docs/arbol.png)

## Instalar

Necesitas:

- VSCodium 1.106 o posterior.
- El SDK de .NET 8 o posterior (`dotnet --version` debe responder).
- Para compilar el paquete: Node.js 22 o posterior.

Compila el paquete desde esta carpeta:

```bash
npm ci
```

```bash
npm run package
```

Instálalo:

```bash
codium --install-extension dist/sharp-bench-0.1.0.vsix
```

Si usas VSCodium en Windows contra WSL (Open Remote - WSL), instálalo **en WSL**: abre la carpeta remota, ve a Extensiones, menú «…», «Instalar desde VSIX…» y elige el archivo.

No la uses en la misma ventana que C# Dev Kit.

## Primer uso

1. Abre una carpeta con una solución (`.sln`, `.slnx`, `.slnf`) o con proyectos `.csproj`. Acepta la confianza del área de trabajo.
2. La vista **Explorador de soluciones** aparece en el Explorador (abajo). La primera vez se despliega sola. Si hay varias soluciones se abre una y puedes cambiarla desde el menú «…».
3. Los paquetes NuGet se restauran solos la primera vez.
4. Pulsa **F5** con un archivo C# abierto, elige «.NET 5+ and .NET Core» y el proyecto de inicio. No hace falta `launch.json`.
5. La vista **Pruebas** lista las pruebas xUnit, NUnit y MSTest. Cada prueba tiene además **Ejecutar prueba | Depurar prueba** encima, en el código (ajuste `sharpbench.testCodeLens`). Los enlaces de la extensión C# se desactivan porque fallan con su servidor Roslyn. En un fixture de NUnit con argumentos, ejecutar una prueba ejecuta el fixture entero y las clases cuyo nombre empiece igual.

## Qué hace

| Área | Funciones |
|---|---|
| Solución | Árbol con carpetas de solución, proyectos, archivos anidados y dependencias. Crear, abrir y cambiar solución; modo sin solución. |
| Proyectos | Nuevo proyecto y archivo desde las plantillas de `dotnet new`, añadir y quitar proyectos, referencias y archivos vinculados. Quitar nunca borra archivos. |
| Compilar | Compilar, recompilar, limpiar, restaurar, publicar, cancelar, elegir configuración, tareas `dotnet`, errores en Problemas. |
| Ejecutar y depurar | Proyecto de inicio, perfiles de `launchSettings.json`, plataforma de destino, iniciar con y sin depurar, iniciar paso a paso, recarga activa con `dotnet watch`. |
| Pruebas | Descubrir desde el código, ejecutar, depurar, mensajes con archivo y línea, cobertura (`coverlet.collector`). |
| NuGet | Buscar en tus orígenes, instalar, actualizar, quitar, marcar paquetes vulnerables, versiones preliminares. |
| Otros | Secretos de usuario, comprobación de estado, recopilar registros, compilación en tiempo de diseño, autocompletado en `.csproj`, esquemas de `appsettings.json` y `launchSettings.json`. |

Textos en inglés y español.

## Qué no hace, o hace distinto

La lista completa, comando a comando, está en [docs/paridad.md](docs/paridad.md). Lo principal:

- **Nada de Visual Studio ni Copilot**: ni cuentas, ni licencias, ni funciones de IA.
- **Recarga activa solo sin depurador** (`dotnet watch`, menú Depurar del proyecto). netcoredbg no la permite mientras depuras; si la pides depurando, se ofrece detener la depuración.
- **Depurador distinto** (netcoredbg, no `vsdbg`): sin Edit and Continue, y algunas expresiones complejas no se evalúan.
- **Sin BuildX**: se compila con `dotnet build`.
- Publicar publica **un proyecto de aplicación** (se pregunta cuál), no la solución entera.
- Los casos de una prueba `[Theory]`/`[TestCase]` se muestran como **una sola prueba**; falla si falla algún caso.
- Las pruebas que el código no deja ver (heredadas o generadas) aparecen en la vista después de ejecutarlas.
- Proyectos que usan solo Microsoft.Testing.Platform (sin VSTest) pueden no ejecutarse desde la vista Pruebas.
- .NET Framework 4.x y la depuración en Windows y macOS **no se han probado**. Se ha probado en Linux (también el servidor de VSCodium para WSL es Linux). La interfaz en español no se ha comprobado en pantalla.

## Si algo falla

- Ejecuta **C#: Comprobar el estado** desde la paleta de comandos. Dice qué falta.
- Mira la salida **Sharp Bench** (panel Salida).
- **.NET: Recopilar registros de Sharp Bench** guarda todo en un archivo. Léelo antes de compartirlo: contiene rutas de tu equipo.

## Desarrollo

```bash
npm test
```

Las pruebas de extremo a extremo usan un VSCodium web sin ventanas. Descárgalo una vez en `.vscodium-test/server` (archivo `vscodium-reh-web-linux-x64-*.tar.gz` de las [publicaciones de VSCodium](https://github.com/VSCodium/vscodium/releases)), instala el navegador con `npx playwright install chromium`, y ejecuta:

```bash
npm run test:e2e
```

`npm run test:e2e` instala el `.vsix` en `.vscodium-test/ext`, así que no toca tu VSCodium. `node --test --import tsx verify/check-edits.ts` comprueba con el `dotnet` real que las ediciones de la solución nunca borran archivos.

## Licencia

[MIT](LICENSE). Las licencias de los paquetes incluidos están en [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt). C# Dev Kit, Visual Studio y VS Code son productos de Microsoft; este proyecto no está afiliado a Microsoft.
