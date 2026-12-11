import { createRoute, useNavigate, useRouter } from '@tanstack/react-router';
import {
  CreateTeamPage,
  parseTeamSettingsSearch,
  TeamSettingsPage,
} from '@/features/workspace-settings';
import { authedRoute } from '@/routes/authed';
import { shellRoute } from '@/routes/shell';

function CreateTeamRoute() {
  const navigate = useNavigate();
  const router = useRouter();
  return (
    <CreateTeamPage
      onCreated={(slug) => {
        void router.invalidate();
        void navigate({
          to: '/w/$ws/projects',
          params: { ws: slug },
        });
      }}
    />
  );
}

/** A04 팀 만들기 */
export const createTeamRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: 'w/new',
  component: CreateTeamRoute,
});

function TeamSettingsRoute() {
  const { ws } = teamSettingsRoute.useParams();
  const { tab } = teamSettingsRoute.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  return (
    <TeamSettingsPage
      ws={ws}
      tab={tab}
      onTabChange={(next) =>
        void navigate({
          to: '/w/$ws/settings',
          params: { ws },
          search: { tab: next },
        })
      }
      onTeamChanged={() => void router.invalidate()}
    />
  );
}

/** F04 ~ F07 팀 설정 */
export const teamSettingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: 'w/$ws/settings',
  staticData: { crumb: '팀 설정' },
  validateSearch: parseTeamSettingsSearch,
  component: TeamSettingsRoute,
});
