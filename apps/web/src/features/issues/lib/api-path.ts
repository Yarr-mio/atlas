/** `/workspaces/:ws/projects/:key/issues`(#301 계약) */
export function issuesPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/issues`;
}
