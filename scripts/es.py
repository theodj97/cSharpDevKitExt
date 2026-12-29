# Spanish texts for run-time messages; writes l10n/bundle.l10n.es.json and fails on a missing one.
import json, subprocess
ES = """Build|Compilar
Publish here|Publicar aquí
Publish folder|Carpeta de publicación
Open Folder|Abrir carpeta
Published to {0}|Publicado en {0}
The design-time build failed. See the terminal for the errors.|La compilación en tiempo de diseño falló. Mira los errores en el terminal.
Binary log written next to {0}|Registro binario guardado junto a {0}
launchSettings.json of {0} is not valid JSON: {1}|El launchSettings.json de {0} no es un JSON válido: {1}
No project in the solution produces an application to run.|Ningún proyecto de la solución genera una aplicación que ejecutar.
Select the startup project|Elige el proyecto de inicio
{0} uses DebugType "{1}". Breakpoints need DebugType "portable".|{0} usa DebugType «{1}». Los puntos de ruptura necesitan DebugType «portable».
The build of {0} failed. Fix the errors in the Problems panel and start again.|La compilación de {0} ha fallado. Corrige los errores del panel Problemas y vuelve a empezar.
Run|Ejecutar
Which project?|¿Qué proyecto?
{0} has no launch profiles. Add Properties/launchSettings.json to define them.|{0} no tiene perfiles de inicio. Añade Properties/launchSettings.json para definirlos.
current|actual
Select a launch profile|Elige un perfil de inicio
{0} targets only {1}.|{0} solo tiene como destino {1}.
Select the target framework to run|Elige la plataforma de destino que ejecutar
Create|Crear
This project has no launchSettings.json. Create one?|Este proyecto no tiene launchSettings.json. ¿Crearlo?
.NET SDK|SDK de .NET
Not found. Install it from https://dotnet.microsoft.com/download or set "dotnet.projectSdkPath".|No encontrado. Instálalo desde https://dotnet.microsoft.com/download o define «dotnet.projectSdkPath».
C# extension (language service and debugger)|Extensión de C# (lenguaje y depurador)
Not installed. Install "{0}" from the Extensions view.|No instalada. Instala «{0}» desde la vista Extensiones.
Debugger (netcoredbg)|Depurador (netcoredbg)
Not downloaded yet. Open a C# file once, or reinstall the C# extension.|Aún no se ha descargado. Abre un archivo C# o reinstala la extensión de C#.
Solution|Solución
No solution file: {0} projects found in the folder.|Sin archivo de solución: {0} proyectos en la carpeta.
No solution or project found. Run "New Project".|No hay ninguna solución ni proyecto. Usa «Nuevo proyecto».
Runtime missing for {0}. Install that .NET runtime.|Falta el runtime para {0}. Instala ese runtime de .NET.
NuGet sources|Orígenes de NuGet
{0} enabled|{0} activados
Sharp Bench|Sharp Bench
User secrets of which project?|¿Los secretos de usuario de qué proyecto?
Could not set a UserSecretsId in {0}.|No se pudo definir un UserSecretsId en {0}.
C# Health Check|Comprobación de estado de C#
Checking…|Comprobando…
{0} things need attention.|{0} cosas necesitan atención.
Everything looks good.|Todo está en orden.
Check again|Volver a comprobar
Save the log. It contains paths from this machine; read it before sharing.|Guarda el registro. Contiene rutas de este equipo; léelo antes de compartirlo.
Open report|Abrir informe
No coverage run yet. Open a Cobertura report, or use "Run with Coverage" in the Test Explorer.|Aún no hay ninguna ejecución con cobertura. Abre un informe Cobertura o usa «Ejecutar con cobertura» en el Explorador de pruebas.
Type to search NuGet packages|Escribe para buscar paquetes NuGet
{0} downloads|{0} descargas
No package matches "{0}"|Ningún paquete coincide con «{0}»
Search failed. Check your connection and NuGet sources: {0}|La búsqueda falló. Revisa la conexión y los orígenes de NuGet: {0}
NuGet|NuGet
Installing {0} {1}|Instalando {0} {1}
Reading versions of {0}|Leyendo las versiones de {0}
No version of {0} was found in your NuGet sources.|No hay ninguna versión de {0} en tus orígenes de NuGet.
installed|instalada
latest|la más reciente
Select a version of {0}|Elige una versión de {0}
Add the package to which project?|¿A qué proyecto añadir el paquete?
{0} has no packages.|{0} no tiene paquetes.
Package to update|Paquete que actualizar
Package to remove|Paquete que quitar
Removing {0}|Quitando {0}
$(folder) Open without a solution (every project in the folder)|$(folder) Abrir sin solución (todos los proyectos de la carpeta)
$(folder-opened) Browse…|$(folder-opened) Examinar…
Select a solution|Elige una solución
Create a Solution File|Crear un archivo de solución
There is no solution file yet.|Todavía no hay archivo de solución.
A solution filter (.slnf) is read only here. Open its solution to change it.|Un filtro de solución (.slnf) es de solo lectura aquí. Abre su solución para cambiarla.
Solution name|Nombre de la solución
Creating the solution|Creando la solución
Reading project templates|Leyendo las plantillas de proyecto
Select a project template|Elige una plantilla de proyecto
Project name|Nombre del proyecto
Create here|Crear aquí
The folder {0} already exists and is not empty.|La carpeta {0} ya existe y no está vacía.
Creating {0}|Creando {0}
Add the file to which project?|¿A qué proyecto añadir el archivo?
Reading item templates|Leyendo las plantillas de archivo
Select a file template|Elige una plantilla de archivo
Name (without extension)|Nombre (sin extensión)
Projects|Proyectos
Add to solution|Añadir a la solución
Adding to the solution|Añadiendo a la solución
Remove which project from the solution?|¿Qué proyecto quitar de la solución?
Remove|Quitar
Remove {0} from the solution? Its files stay on disk.|¿Quitar {0} de la solución? Sus archivos se quedan en el disco.
Removing from the solution|Quitando de la solución
Link the file into which project?|¿En qué proyecto vincular el archivo?
Add link|Añadir vínculo
That file is already inside the project folder.|Ese archivo ya está dentro de la carpeta del proyecto.
Add a reference to which project?|¿A qué proyecto añadir la referencia?
There is no other project left to reference.|No queda ningún otro proyecto que referenciar.
Projects to reference|Proyectos que referenciar
Adding references|Añadiendo referencias
Remove a reference from which project?|¿De qué proyecto quitar la referencia?
This project references no other project.|Este proyecto no referencia ningún otro.
References to remove|Referencias que quitar
Removing references|Quitando referencias
Configuration used to build, run and test|Configuración con la que se compila, ejecuta y prueba
{0} is not part of the open solution.|{0} no forma parte de la solución abierta.
The .NET SDK was not found. Install it, or set "dotnet.projectSdkPath" to the dotnet executable.|No se encuentra el SDK de .NET. Instálalo o define «dotnet.projectSdkPath» con el ejecutable dotnet.
Restoring NuGet packages…|Restaurando paquetes NuGet…
Which project do you want to publish?|¿Qué proyecto quieres publicar?
Stop Debugging and Start Hot Reload|Detener la depuración e iniciar la recarga activa
Hot Reload runs without the debugger.|La recarga activa funciona sin el depurador.
startup|inicio
Run Test|Ejecutar prueba
Tests of a fixture with arguments can only be selected by the start of the class name, so the whole fixture runs, and any class whose name starts the same way.|Las pruebas de un fixture con argumentos solo se pueden seleccionar por el principio del nombre de la clase, así que se ejecuta el fixture entero y las clases cuyo nombre empiece igual.
Debug Test|Depurar prueba
Run All Tests|Ejecutar todas las pruebas
Debug All Tests|Depurar todas las pruebas
The test process crashed before this test finished. See the test output.|El proceso de pruebas se cerró antes de terminar esta prueba. Mira la salida de la prueba.
No test matched this name. Run its class or project.|Ninguna prueba coincide con este nombre. Ejecuta su clase o su proyecto.
Restoring packages failed. See the output for the reason.|No se pudieron restaurar los paquetes. Mira el motivo en la salida.
Show Output|Mostrar salida
A group of properties.|Un grupo de propiedades.
A group of items such as files and references.|Un grupo de elementos, como archivos y referencias.
A named step of the build.|Un paso con nombre de la compilación.
Includes another MSBuild file.|Incluye otro archivo de MSBuild.
The framework the project is built for, such as net10.0.|La plataforma para la que se compila, como net10.0.
Several frameworks separated by semicolons.|Varias plataformas separadas por punto y coma.
Exe, WinExe or Library.|Exe, WinExe o Library.
Nullable reference types: enable or disable.|Tipos de referencia anulables: enable o disable.
Adds the common using directives automatically.|Añade solas las directivas using habituales.
The C# language version.|La versión del lenguaje C#.
The namespace given to new files.|El espacio de nombres de los archivos nuevos.
The name of the built assembly.|El nombre del ensamblado generado.
The version of the assembly and package.|La versión del ensamblado y del paquete.
Fails the build on any warning.|La compilación falla con cualquier advertencia.
Warning codes to silence, separated by semicolons.|Códigos de advertencia que silenciar, separados por punto y coma.
Warning codes that fail the build.|Códigos de advertencia que hacen fallar la compilación.
Preprocessor symbols.|Símbolos de preprocesador.
Allows unsafe code.|Permite código unsafe.
Writes the XML documentation file.|Genera el archivo de documentación XML.
Identifies the user secrets of this project.|Identifica los secretos de usuario de este proyecto.
Whether the project produces a NuGet package.|Si el proyecto genera un paquete NuGet.
Marks a test project.|Marca un proyecto de pruebas.
Publishes the runtime together with the app.|Publica el runtime junto con la aplicación.
The platform to publish for, such as linux-x64.|La plataforma para la que publicar, como linux-x64.
Compiles ahead of time when publishing.|Compila de forma anticipada al publicar.
A NuGet package the project uses.|Un paquete NuGet que usa el proyecto.
Another project the project uses.|Otro proyecto que usa el proyecto.
A shared framework, such as Microsoft.AspNetCore.App.|Un marco compartido, como Microsoft.AspNetCore.App.
A source file that is compiled.|Un archivo de código que se compila.
A file published with the app.|Un archivo que se publica con la aplicación.
A file that takes no part in the build.|Un archivo que no interviene en la compilación.
A file stored inside the assembly.|Un archivo guardado dentro del ensamblado.
A global using directive.|Una directiva using global.
The central version of a package.|La versión central de un paquete.
Lets another assembly see internal members.|Permite a otro ensamblado ver los miembros internos.
Runs a command.|Ejecuta un comando.
Writes a message to the build log.|Escribe un mensaje en el registro de compilación.
Copies files.|Copia archivos.
Opened {0}. This folder has {1} solution files.|Se ha abierto {0}. Esta carpeta tiene {1} archivos de solución.
Switch Solution|Cambiar de solución
Could not read {0}: {1}|No se pudo leer {0}: {1}
Debug|Depurar
Run with Coverage|Ejecutar con cobertura
(global)|(global)
The test run failed: {0}|La ejecución de pruebas falló: {0}
{0} targets {1}, but that .NET runtime is not installed. Install it, or turn on "dotnet.testWindow.skipTargetFrameworkCompatibilityCheck".|{0} tiene como destino {1}, pero ese runtime de .NET no está instalado. Instálalo o activa «dotnet.testWindow.skipTargetFrameworkCompatibilityCheck».
The tests did not run: the build or the test host failed. See the test output.|Las pruebas no se ejecutaron: falló la compilación o el host de pruebas. Mira la salida de las pruebas.
{0} produced no coverage. Add the package "coverlet.collector" to the test project.|{0} no ha generado cobertura. Añade el paquete «coverlet.collector» al proyecto de pruebas.
Workspace|Área de trabajo
{0} projects · {1}|{0} proyectos · {1}
no solution file · {0}|sin archivo de solución · {0}
Every project in this folder. Use "Create a Solution File" to save it.|Todos los proyectos de la carpeta. Usa «Crear un archivo de solución» para guardarla.
This project failed to load|No se ha podido cargar este proyecto
Dependencies|Dependencias
linked|vinculado
Packages|Paquetes
This package version has a known vulnerability. Update it.|Esta versión del paquete tiene una vulnerabilidad conocida. Actualízala.
Frameworks|Marcos
New Project…|Nuevo proyecto…
No .NET solution or project in this folder.|No hay ninguna solución ni proyecto .NET en esta carpeta.
No project in the solution can be used for this.|Ningún proyecto de la solución sirve para esto.
Type a name|Escribe un nombre
A name cannot contain < > : " / \\ | ? *|Un nombre no puede contener < > : " / \\ | ? *
Some target runtimes of {0} are not installed; running the tests on {1}.|Faltan runtimes de algunas plataformas de {0}; las pruebas se ejecutan en {1}.
A name cannot start with "." or "-", or end with "." or a space|Un nombre no puede empezar por «.» o «-», ni terminar en «.» o espacio"""
table = {}
for line in ES.split('\n'):
    # The pattern with a "|" inside the text is split in the middle.
    if line.startswith('A name cannot contain'):
        en = 'A name cannot contain < > : " / \\ | ? *'; es = 'Un nombre no puede contener < > : " / \\ | ? *'
    else:
        en, es = line.split('|', 1)
    table[en] = es
used = json.loads(subprocess.check_output(['node', '-e', 'import("./scripts/strings.mjs").then(m=>console.log(JSON.stringify(m.strings())))']))
missing = [s for s in used if s not in table]
assert not missing, missing
json.dump({s: table[s] for s in used}, open('l10n/bundle.l10n.es.json', 'w'), ensure_ascii=False, indent=2)
print(len(used), 'strings translated')
