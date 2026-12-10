import { authedRoute } from '@/routes/authed';
import { indexRoute } from '@/routes/index';
import { holdInviteRoute, inviteRoute } from '@/routes/invite';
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
import { createTeamRoute, teamSettingsRoute } from '@/routes/team';

export const routeTree = rootRoute.addChildren([
  loginRoute,
  meSettingsRoute,
  inviteRoute,
  holdInviteRoute,
  authedRoute.addChildren([
    indexRoute,
    createTeamRoute,
    teamSettingsRoute,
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
  ]),
]);
