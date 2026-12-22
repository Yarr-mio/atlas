/** `/workspaces/:ws/projects/:key`(이슈 · 라벨 주소의 앞부분) */
export function projectApiPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}`;
}

/** `/workspaces/:ws/projects/:key/issues` */
export function issuesPath(ws: string, projectKey: string): string {
  return `${projectApiPath(ws, projectKey)}/issues`;
}
