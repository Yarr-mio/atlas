/**
 * 쿼리 키 팩토리 (ST-3 · ST-13). 팀 데이터는 `['ws', 팀 주소, 도메인, ...]`, 팀과 무관한 내 데이터는 `['me', ...]`.
 * 팀 자리는 URL의 팀 주소(slug)다. 화면이 slug로 읽고 SSE 연결도 slug로 연다.
 * 무효화 표(shared/realtime)가 기능 폴더를 import할 수 없어(F-3) 키는 여기 한 곳에 둔다
 */
const WS = 'ws';
const ME = 'me';

const scope = (ws: string) => [WS, ws] as const;

export const wsKeys = {
  all: scope,
  detail: (ws: string) => [...scope(ws), 'detail'] as const,
  members: (ws: string) => [...scope(ws), 'members'] as const,
  invites: (ws: string) => [...scope(ws), 'invites'] as const,
  agentGuide: (ws: string) => [...scope(ws), 'agent-guide'] as const,
  audit: (ws: string) => [...scope(ws), 'audit'] as const,
  auditList: (ws: string, filter: unknown) =>
    [...wsKeys.audit(ws), filter] as const,
  /** 프로젝트 목록 · 상세 · 기획 문서 목록이 모두 이 아래다 */
  projects: (ws: string) => [...scope(ws), 'projects'] as const,
  project: (ws: string, projectKey: string) =>
    [...wsKeys.projects(ws), projectKey] as const,
  planning: (ws: string, projectKey: string) =>
    [...wsKeys.project(ws, projectKey), 'planning'] as const,
  /** 기획 문서 승인자(F08 · CD-31) */
  approvers: (ws: string, projectKey: string) =>
    [...wsKeys.project(ws, projectKey), 'approvers'] as const,
  trash: (ws: string) => [...scope(ws), 'trash'] as const,
  trashList: (ws: string, projectKey: string) =>
    [...wsKeys.trash(ws), projectKey] as const,
  links: (ws: string, projectId: string) =>
    [...scope(ws), 'links', projectId] as const,
  review: (ws: string, projectId: string) =>
    [...scope(ws), 'review', projectId] as const,
  /** 모든 프로젝트의 개발 연결(담당 · 이은 개발 문서) */
  allDevStatus: (ws: string) => [...scope(ws), 'dev-status'] as const,
  devStatus: (ws: string, projectId: string) =>
    [...wsKeys.allDevStatus(ws), projectId] as const,
  search: (ws: string) => [...scope(ws), 'search'] as const,
  /** 이슈 · 라벨(W13). SSE issue가 이 아래를 모두 무효화한다 */
  issues: (ws: string) => [...scope(ws), 'issues'] as const,
  issueList: (ws: string, projectKey: string, query: unknown) =>
    [...wsKeys.issues(ws), projectKey, 'list', query] as const,
  issue: (ws: string, projectKey: string, number: number) =>
    [...wsKeys.issues(ws), projectKey, 'detail', number] as const,
  issueBoard: (ws: string, projectKey: string, query: string) =>
    [...wsKeys.issues(ws), projectKey, 'board', query] as const,
  labels: (ws: string, projectKey: string) =>
    [...wsKeys.issues(ws), projectKey, 'labels'] as const,
  /** 이슈 상세 타임라인(댓글 · 진행 기록) */
  issueTimeline: (ws: string, projectKey: string, number: number) =>
    [...wsKeys.issues(ws), projectKey, 'timeline', number] as const,
  /** 모든 기획 문서의 버전. 승인자가 바뀌면 `승인` 버튼 표시를 함께 다시 읽는다 */
  allVersions: (ws: string) => [...scope(ws), 'versions'] as const,
  /** 기획 문서 버전(목록 · 현재 버전 · 머리 표시) */
  versions: (ws: string, documentId: string) =>
    [...wsKeys.allVersions(ws), documentId] as const,
  versionList: (ws: string, documentId: string) =>
    [...wsKeys.versions(ws, documentId), 'list'] as const,
  versionCompare: (ws: string, documentId: string, from: string, to: string) =>
    [...wsKeys.versions(ws, documentId), 'compare', from, to] as const,
  /** QA 건 목록 · 상세. SSE는 projectId만 실으므로 키도 프로젝트 id를 쓴다 */
  qaCases: (ws: string, projectId: string) =>
    [...scope(ws), 'qa-cases', projectId] as const,
  qaCase: (ws: string, projectId: string, qaCaseId: string) =>
    [...wsKeys.qaCases(ws, projectId), qaCaseId] as const,
  qaBugs: (ws: string, projectId: string) =>
    [...scope(ws), 'qa-bugs', projectId] as const,
  qaIncidents: (ws: string, projectId: string) =>
    [...scope(ws), 'qa-incidents', projectId] as const,
  /** 내 할 일. QA 건, TC, 버그 리포트에서 계산하므로 qa_case와 qa_bug가 무효화한다 */
  qaTasks: (ws: string, projectId: string) =>
    [...scope(ws), 'qa-tasks', projectId] as const,
  /** 개발 문서 트리 · 머리. SSE dev_doc · project_repository는 projectId만 실어 이 앞부분 전체를 무효화한다 */
  devDocs: (ws: string) => [...scope(ws), 'dev-docs'] as const,
  devDocTree: (ws: string, projectKey: string) =>
    [...wsKeys.devDocs(ws), projectKey, 'tree'] as const,
  devDocHead: (ws: string, projectKey: string, devDocId: string) =>
    [...wsKeys.devDocs(ws), projectKey, 'head', devDocId] as const,
  /** 새 문서 창의 기획 연결 후보(D-17): 폴더 · 제목마다 */
  planningSuggestions: (
    ws: string,
    projectKey: string,
    folder: string,
    title: string,
  ) =>
    [
      ...wsKeys.devDocs(ws),
      projectKey,
      'planning-suggestions',
      folder,
      title,
    ] as const,
  /** 고정 문서마다 위키링크로 가리킬 수 있는 이름. 항목 이름이 바뀌면 SSE dev_doc이 무효화한다 */
  wikilinkNames: (ws: string, projectKey: string) =>
    [...wsKeys.devDocs(ws), projectKey, 'wikilink-names'] as const,
  /** 개발 문서 이력(L2). SSE dev_doc_history가 이 앞부분 전체를 무효화한다 */
  devDocHistories: (ws: string) => [...scope(ws), 'dev-doc-history'] as const,
  devDocHistory: (ws: string, projectKey: string, devDocId: string) =>
    [...wsKeys.devDocHistories(ws), projectKey, devDocId] as const,
  /** 기획 문서 에이전트 제안 · 바로 반영 되돌리기(W14-05) */
  proposals: (ws: string, documentId: string) =>
    [...scope(ws), 'proposals', documentId] as const,
  revertibleChanges: (ws: string, documentId: string) =>
    [...scope(ws), 'proposals', documentId, 'revertible'] as const,
  /** 프로젝트에 연결한 레포(F09 · D10) */
  repositories: (ws: string) => [...scope(ws), 'repositories'] as const,
  repositoryList: (ws: string, projectKey: string) =>
    [...wsKeys.repositories(ws), projectKey] as const,
  /** 문서 댓글 대화(CM-1 ~ 6) */
  comments: (ws: string, documentId: string) =>
    [...scope(ws), 'comments', documentId] as const,
  /** 팀 안의 내 것 */
  mine: (ws: string) => [...scope(ws), ME] as const,
  preferences: (ws: string) => [...wsKeys.mine(ws), 'preferences'] as const,
  /** 나에게 온 요청: 목록(탭별) · 미해결 수 */
  inbox: (ws: string) => [...wsKeys.mine(ws), 'inbox'] as const,
  inboxList: (ws: string, tab: string) =>
    [...wsKeys.inbox(ws), 'list', tab] as const,
  inboxCount: (ws: string) => [...wsKeys.inbox(ws), 'count'] as const,
};

export const meKeys = {
  all: [ME] as const,
  workspaces: [ME, 'workspaces'] as const,
  profile: [ME, 'profile'] as const,
  identities: [ME, 'identities'] as const,
  sessions: [ME, 'sessions'] as const,
  agentGrants: [ME, 'agent-grants'] as const,
};

/** 보관한 초대(쿠키) 한 건 */
export const inviteKeys = {
  current: ['invite', 'current'] as const,
};
