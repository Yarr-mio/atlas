import { indexRoute } from '@/routes/index';
import { projectIndexRoute, projectRoute } from '@/routes/project';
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
  projectRoute.addChildren([
    projectIndexRoute,
    planningRoute,
    devDocsRoute,
    qaRoute,
    trashRoute,
    projectSettingsRoute,
  ]),
]);
