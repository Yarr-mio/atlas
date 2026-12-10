import { indexRoute } from '@/routes/index';
import { loginRoute } from '@/routes/login';
import { meSettingsRoute } from '@/routes/me-settings';
import { projectIndexRoute, projectRoute } from '@/routes/project';
import { createProjectRoute, projectListRoute } from '@/routes/projects';
import {
  devDocsRoute,
  planningRoute,
  projectSettingsRoute,
  qaRoute,
  trashRoute,
} from '@/routes/project-areas';
import { rootRoute } from '@/routes/root';

export const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  meSettingsRoute,
  projectListRoute,
  createProjectRoute,
  projectRoute.addChildren([
    projectIndexRoute,
    planningRoute,
    devDocsRoute,
    qaRoute,
    trashRoute,
    projectSettingsRoute,
  ]),
]);
