// Every change to a solution or project goes through these dotnet command lines, so they can be checked
// against real files (verify/check-edits.ts). None of them deletes a source file.
export const addToSolution = (sln: string, projects: string[], folder = '') =>
  ['sln', sln, 'add', ...(folder ? ['--solution-folder', folder] : []), ...projects];
export const removeFromSolution = (sln: string, project: string) => ['sln', sln, 'remove', project];
export const addReferences = (project: string, refs: string[]) => ['add', project, 'reference', ...refs];
export const removeReferences = (project: string, refs: string[]) => ['remove', project, 'reference', ...refs];
export const addPackage = (project: string, id: string, version: string) => ['add', project, 'package', id, '--version', version];
export const removePackage = (project: string, id: string) => ['remove', project, 'package', id];

/** Only projects the solution lists can be removed from it. */
export const canRemoveProject = (listed: { path: string }[], project: string) => listed.some((p) => p.path === project);
