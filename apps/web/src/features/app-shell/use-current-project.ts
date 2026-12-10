import { useParams } from '@tanstack/react-router';
import { useShellData } from '@/features/app-shell/shell-data';
import type { ShellWorkspace } from '@/features/app-shell/shell-data';

export interface CurrentProject {
  ws: string;
  projectKey: string;
  workspace: ShellWorkspace | undefined;
}

export function useCurrentProject(): CurrentProject {
  const { ws, projectKey } = useParams({
    from: '/_authed/w/$ws/p/$projectKey',
  });
  const { workspaces } = useShellData();
  const workspace = workspaces.find((item) => item.slug === ws);
  return { ws, projectKey, workspace };
}
