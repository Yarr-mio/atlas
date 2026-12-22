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
  DevDocPage,
  DevDocsHome,
  DevDocsLayout,
  NewDevDocDialog,
  opensAtCommon,
  parseDevDocSearch,
  parseNewDevDocSearch,
} from '@/features/dev-docs';
import {
  ConnectionNotices,
  PresenceAvatars,
} from '@/features/document-presence';
import {
  parsePlanningSearch,
  PlanningDocumentPage,
} from '@/features/planning-document';
import { ProjectSettingsPage, usePlanningDocument } from '@/features/project';
import {
  parseQaCaseKey,
  parseQaDetailSearch,
  parseQaListSearch,
  qaDetailPanel,
  qaDetailSearch,
  qaDetailTab,
  QA_CASE_KEY_KIND,
  QA_LIST_NEW,
  QaCaseDetailPage,
  QaCaseKeyInvalid,
  QaListPage,
  QaPendingPage,
} from '@/features/qa';
import { useRememberRecentDocument } from '@/features/search';
import { TrashPage } from '@/features/trash';
import { UnviewableDocument } from '@/features/unviewable-document';
import { CollabAwarenessProvider, useCollabDocument } from '@/shared/collab';
import { projectRoute } from '@/routes/project';

interface DocumentSessionProps {
  documentId: string;
  kind: PlanningKind;
}

/** 기획 문서 연결 하나를 열어 접속자/연결 토스트와 문서 화면을 붙임 */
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

function DevDocsLayoutRoute() {
  const { ws, projectKey } = devDocsRoute.useParams();
  return <DevDocsLayout ws={ws} projectKey={projectKey} />;
}

/** 개발 문서 영역(D04). 문서 주소는 docs/:devDocId(IA-4) */
export const devDocsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'docs',
  staticData: { area: 'dev', crumb: AREA_TITLE.dev },
  component: DevDocsLayoutRoute,
});

function DevDocsIndexRoute() {
  const { ws, projectKey } = devDocsIndexRoute.useParams();
  return <DevDocsHome ws={ws} projectKey={projectKey} />;
}

export const devDocsIndexRoute = createRoute({
  getParentRoute: () => devDocsRoute,
  path: '/',
  component: DevDocsIndexRoute,
});

function NewDevDocRoute() {
  const { ws, projectKey } = newDevDocRoute.useParams();
  const search = newDevDocRoute.useSearch();
  const navigate = useNavigate();
  return (
    <>
      <DevDocsHome ws={ws} projectKey={projectKey} />
      <NewDevDocDialog
        ws={ws}
        projectKey={projectKey}
        open
        common={opensAtCommon(search)}
        onClose={() => {
          void navigate({
            to: '/w/$ws/p/$projectKey/docs',
            params: { ws, projectKey },
          });
        }}
        onCreated={(devDocId) => {
          void navigate({
            to: '/w/$ws/p/$projectKey/docs/$devDocId',
            params: { ws, projectKey, devDocId },
          });
        }}
      />
    </>
  );
}

/** D03 새 문서(모달) */
export const newDevDocRoute = createRoute({
  getParentRoute: () => devDocsRoute,
  path: 'new',
  validateSearch: parseNewDevDocSearch,
  staticData: { crumb: '새 문서' },
  component: NewDevDocRoute,
});

function DevDocRoute() {
  const { ws, projectKey, devDocId } = devDocRoute.useParams();
  const search = devDocRoute.useSearch();
  return (
    <DevDocPage
      key={devDocId}
      ws={ws}
      projectKey={projectKey}
      devDocId={devDocId}
      search={search}
    />
  );
}

/** D01 개발 문서 하나. 화면은 지연 로딩한다 */
export const devDocRoute = createRoute({
  getParentRoute: () => devDocsRoute,
  path: '$devDocId',
  validateSearch: parseDevDocSearch,
  component: DevDocRoute,
});

/** QA 영역이며 목록은 qa 경로이고 나머지 하위 주소는 아직 보류 안내 */
export const qaRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'qa',
  staticData: { area: 'qa', crumb: AREA_TITLE.qa },
});

function QaListRoute() {
  const { ws, projectKey } = qaIndexRoute.useParams();
  const { new: createOpen } = qaIndexRoute.useSearch();
  const navigate = useNavigate();
  const go = (search: ReturnType<typeof parseQaListSearch>) => {
    void navigate({
      to: '/w/$ws/p/$projectKey/qa',
      params: { ws, projectKey },
      search,
    });
  };
  return (
    <QaListPage
      ws={ws}
      projectKey={projectKey}
      teamName={useTeamName(ws)}
      createOpen={createOpen === QA_LIST_NEW}
      onCreateOpen={() => go({ new: QA_LIST_NEW })}
      onCreateClose={() => go({})}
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

function QaDetailRoute() {
  const { ws, projectKey, qaKey } = qaDetailRoute.useParams();
  const search = qaDetailRoute.useSearch();
  const tab = qaDetailTab(search);
  const navigate = useNavigate();
  const parsed = parseQaCaseKey(qaKey);
  const go = (next: ReturnType<typeof qaDetailSearch>) => {
    void navigate({
      to: '/w/$ws/p/$projectKey/qa/$qaKey',
      params: { ws, projectKey, qaKey },
      search: next,
    });
  };
  if (parsed.kind === QA_CASE_KEY_KIND.other) {
    return <OnHoldNotice />;
  }
  if (parsed.kind === QA_CASE_KEY_KIND.invalid) {
    return <QaCaseKeyInvalid />;
  }
  return (
    <QaCaseDetailPage
      ws={ws}
      projectKey={projectKey}
      seq={parsed.seq}
      tab={tab}
      panel={qaDetailPanel(search)}
      onTabChange={(next) => go(qaDetailSearch({ tab: next }))}
      onPanelChange={(next) => go(qaDetailSearch({ tab, panel: next }))}
    />
  );
}

/** QA 건 상세이며 번호가 아닌 한 칸 주소는 보류 안내 */
export const qaDetailRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: '$qaKey',
  validateSearch: parseQaDetailSearch,
  component: QaDetailRoute,
});

function QaBugsRoute() {
  return <QaPendingPage title="버그 리포트" />;
}

/** L06 버그 리포트 목록 자리 */
export const qaBugsRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: 'bugs',
  staticData: { crumb: '버그 리포트' },
  component: QaBugsRoute,
});

function QaBugDetailRoute() {
  const { bugKey } = qaBugDetailRoute.useParams();
  return <QaPendingPage title={bugKey} crumbs={['버그 리포트', bugKey]} />;
}

/** L07 버그 리포트 상세 자리 */
export const qaBugDetailRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: 'bugs/$bugKey',
  component: QaBugDetailRoute,
});

/** 아직 없는 QA 하위 화면 */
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
