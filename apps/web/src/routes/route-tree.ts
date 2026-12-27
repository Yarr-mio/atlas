import { authedRoute } from '@/routes/authed';
import { indexRoute } from '@/routes/index';
import {
  issueBoardRoute,
  issueDetailRoute,
  issueListRoute,
  issuesRoute,
  issueTeamRoute,
} from '@/routes/issues';
import { holdInviteRoute, inviteRoute } from '@/routes/invite';
import { loginRoute } from '@/routes/login';
import { meSettingsRoute } from '@/routes/me-settings';
import { oauthConsentRoute } from '@/routes/oauth-consent';
import { projectIndexRoute, projectRoute } from '@/routes/project';
import { createProjectRoute, projectListRoute } from '@/routes/projects';
import {
  devDocRoute,
  devDocsIndexRoute,
  devDocsRoute,
  newDevDocRoute,
  planningRoute,
  projectSettingsRoute,
  qaDetailRoute,
  qaHoldRoute,
  qaIndexRoute,
  qaRoute,
  trashRoute,
} from '@/routes/project-areas';
import { qaBugDetailRoute, qaBugsRoute } from '@/routes/qa-bug-routes';
import {
  qaIncidentDetailRoute,
  qaIncidentsRoute,
} from '@/routes/qa-incident-routes';
import { qaMineRoute } from '@/routes/qa-mine-route';
import { rootRoute } from '@/routes/root';
import { shellRoute } from '@/routes/shell';
import { createTeamRoute, teamSettingsRoute } from '@/routes/team';

export const routeTree = rootRoute.addChildren([
  loginRoute,
  oauthConsentRoute,
  inviteRoute,
  holdInviteRoute,
  authedRoute.addChildren([
    indexRoute,
    createTeamRoute,
    createProjectRoute,
    shellRoute.addChildren([
      projectListRoute,
      teamSettingsRoute,
      meSettingsRoute,
      projectRoute.addChildren([
        projectIndexRoute,
        planningRoute,
        devDocsRoute.addChildren([
          devDocsIndexRoute,
          newDevDocRoute,
          devDocRoute,
        ]),
        qaRoute.addChildren([
          qaIndexRoute,
          qaBugsRoute,
          qaBugDetailRoute,
          qaIncidentsRoute,
          qaIncidentDetailRoute,
          qaMineRoute,
          qaDetailRoute,
          qaHoldRoute,
        ]),
        issuesRoute.addChildren([
          issueBoardRoute,
          issueListRoute,
          issueTeamRoute,
          issueDetailRoute,
        ]),
        trashRoute,
        projectSettingsRoute,
      ]),
    ]),
  ]),
]);
