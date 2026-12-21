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
import { parseQaListSearch, QA_LIST_NEW, QaListPage } from '@/features/qa';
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

/** QA 영역. 목록은 /qa, 나머지 하위 주소는 아직 보류 안내 */
export const qaRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'qa',
  staticData: { area: 'qa', crumb: AREA_TITLE.qa },
});

function QaListRoute() {
  const { ws, projectKey } = qaIndexRoute.useParams();
  const { new: createOpen } = qaIndexRoute.useSearch();
  const navigate = useNavigate();
  return (
    <QaListPage
      ws={ws}
      projectKey={projectKey}
      teamName={useTeamName(ws)}
      createOpen={createOpen === QA_LIST_NEW}
      onCreateOpen={() => {
        void navigate({
          to: '/w/$ws/p/$projectKey/qa',
          params: { ws, projectKey },
          search: { new: QA_LIST_NEW },
        });
      }}
      onCreateClose={() => {
        void navigate({
          to: '/w/$ws/p/$projectKey/qa',
          params: { ws, projectKey },
          search: {},
        });
      }}
    />
  );
}

/** L01 */
export const qaIndexRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: '/',
  staticData: { crumb: 'QA 건' },
  validateSearch: parseQaListSearch,
  component: QaListRoute,
});

/** 버그 리포트 등 아직 없는 QA 하위 화면 */
export const qaHoldRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: '$',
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
