import type { ShellProject } from '@/features/app-shell/shell-data';

export function matchesProject(project: ShellProject, query: string): boolean {
  const needle = query.trim().toLowerCase();
  return (
    project.key.toLowerCase().includes(needle) ||
    project.name.toLowerCase().includes(needle)
  );
}
