import { CollabDenyReason } from '@polaris/schema';
import { createRoute, notFound, useNavigate } from '@tanstack/react-router';
import {
  AREA_TITLE,
  isPlanningKind,
  OnHoldNotice,
  type PlanningKind,
  TopBarPresence,
  useForgetProject,
  useTeamName,
} from '@/features/app-shell';
import {
  ConnectionNotices,
  PresenceAvatars,
} from '@/features/document-presence';
import {
  parsePlanningSearch,
  PlanningDocumentPage,
} from '@/features/planning-document';
import { ProjectSettingsPage, usePlanningDocument } from '@/features/project';
import { useRememberRecentDocument } from '@/features/search';
import { TrashPage } from '@/features/trash';
import { UnviewableDocument } from '@/features/unviewable-document';
import { CollabAwarenessProvider, useCollabDocument } from '@/shared/collab';
import { projectRoute } from '@/routes/project';

function EmptyBody() {
  return null;
}

interface DocumentSessionProps {
  documentId: string;
  kind: PlanningKind;
}

/** 기획 문서 연결 하나를 열어 접속자 · 연결 토스트와 문서 화면을 붙인다 */
function DocumentSession({ documentId, kind }: DocumentSessionProps) {
  const { ws, projectKey } = planningRoute.useParams();
  const { doc, connection, presence, awareness } =
    useCollabDocument(documentId);
  useRememberRecentDocument(ws, projectKey, kind, connection.loaded);
  if (connection.denied === CollabDenyReason.enum.not_found) {
    return <UnviewableDocument />;
  }
  return (
    <>
      <TopBarPresence>
        <PresenceAvatars others={presence.others} />
      </TopBarPresence>
      <ConnectionNotices connection={connection} />
      <CollabAwarenessProvider value={awareness}>
        <PlanningDocumentPage
          kind={kind}
          documentId={documentId}
          doc={doc}
          connection={connection}
        />
      </CollabAwarenessProvider>
    </>
  );
}

function PlanningBody() {
  const { ws, projectKey, kind } = planningRoute.useParams();
  const { documentId, unviewable } = usePlanningDocument(ws, projectKey, kind);
  if (unviewable || !isPlanningKind(kind)) {
    return <UnviewableDocument />;
  }
  return documentId ? (
    <DocumentSession key={documentId} documentId={documentId} kind={kind} />
  ) : null;
}

export const planningRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'planning/$kind',
  staticData: { area: 'planning', crumb: AREA_TITLE.planning },
  validateSearch: parsePlanningSearch,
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
