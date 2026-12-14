import { CollabDenyReason } from '@polaris/schema';
import { createRoute, notFound, useNavigate } from '@tanstack/react-router';
import {
  AREA_TITLE,
  isPlanningKind,
  OnHoldNotice,
  TopBarPresence,
  useForgetProject,
  useTeamName,
} from '@/features/app-shell';
import {
  ConnectionNotices,
  PresenceAvatars,
} from '@/features/document-presence';
import { ProjectSettingsPage, usePlanningDocument } from '@/features/project';
import { TrashPage } from '@/features/trash';
import { UnviewableDocument } from '@/features/unviewable-document';
import { useCollabDocument } from '@/shared/collab';
import { projectRoute } from '@/routes/project';

function EmptyBody() {
  return null;
}

/** 문서 연결 하나를 열어 접속자 · 연결 토스트를 붙인다. 편집 화면은 편집기 웨이브에서 이 자리에 들어온다 */
function DocumentSession({ documentId }: { documentId: string }) {
  const { connection, presence } = useCollabDocument(documentId);
  if (connection.denied === CollabDenyReason.enum.not_found) {
    return <UnviewableDocument />;
  }
  return (
    <>
      <TopBarPresence>
        <PresenceAvatars others={presence.others} />
      </TopBarPresence>
      <ConnectionNotices connection={connection} />
    </>
  );
}

function PlanningBody() {
  const { ws, projectKey, kind } = planningRoute.useParams();
  const { documentId, unviewable } = usePlanningDocument(ws, projectKey, kind);
  if (unviewable) {
    return <UnviewableDocument />;
  }
  return documentId ? (
    <DocumentSession key={documentId} documentId={documentId} />
  ) : null;
}

export const planningRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'planning/$kind',
  staticData: { area: 'planning', crumb: AREA_TITLE.planning },
  beforeLoad: ({ params }) => {
    if (!isPlanningKind(params.kind)) {
      notFound({ throw: true });
    }
  },
  component: PlanningBody,
});

export const devDocsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'docs',
  staticData: { area: 'dev', crumb: AREA_TITLE.dev },
  component: EmptyBody,
});

/** QA 화면 보류 중(IA-3): /qa 아래 모든 경로가 안내 하나 */
export const qaRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'qa/$',
  staticData: { area: 'qa', crumb: AREA_TITLE.qa },
  component: OnHoldNotice,
});

function TrashRoute() {
  const { ws, projectKey } = trashRoute.useParams();
  return (
    <TrashPage ws={ws} projectKey={projectKey} teamName={useTeamName(ws)} />
  );
}

/** F10 */
export const trashRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'trash',
  staticData: { crumb: '휴지통' },
  component: TrashRoute,
});

function ProjectSettingsRoute() {
  const { ws, projectKey } = projectSettingsRoute.useParams();
  const navigate = useNavigate();
  const forgetProject = useForgetProject();
  return (
    <ProjectSettingsPage
      ws={ws}
      projectKey={projectKey}
      teamName={useTeamName(ws)}
      onDeleted={() => {
        forgetProject({ ws, projectKey });
        void navigate({ to: '/w/$ws/projects', params: { ws }, replace: true });
      }}
    />
  );
}

/** F08 */
export const projectSettingsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'settings',
  staticData: { crumb: '프로젝트 설정' },
  component: ProjectSettingsRoute,
});
