export interface SearchableProject {
  key: string;
  name: string;
}

export function matchesProject(
  project: SearchableProject,
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  return (
    project.key.toLowerCase().includes(needle) ||
    project.name.toLowerCase().includes(needle)
  );
}
