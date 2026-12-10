import { useParams } from '@tanstack/react-router';
import { useShellData } from '@/features/app-shell/shell-data';
import type {
  ShellProject,
  ShellWorkspace,
} from '@/features/app-shell/shell-data';

export interface CurrentProject {
  ws: string;
  projectKey: string;
  workspace: ShellWorkspace | undefined;
  project: ShellProject | undefined;
}

export function useCurrentProject(): CurrentProject {
  const { ws, projectKey } = useParams({
    from: '/_authed/w/$ws/p/$projectKey',
  });
  const { workspaces } = useShellData();
  const workspace = workspaces.find((item) => item.slug === ws);
  const project = workspace?.projects.find((item) => item.key === projectKey);
  return { ws, projectKey, workspace, project };
}
