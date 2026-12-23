import type {
  CreateCommonDevDocInput,
  CreateDevBranchInput,
  CreateDevDocInput,
  DevDocCategory,
  DevDocCommonDoc,
  DevDocFilter,
  DevDocHead,
  DevDocPerson,
  DevDocStatus,
  DevDocTreeBranch,
  DevDocTreeDoc,
  ProjectRepository,
} from '@polaris/schema';
import {
  commonDevDocPath,
  devBranchSlug,
  devDocBaseFileName,
  devDocDate,
  devDocPath,
  FIXED_DEV_DOC_KINDS,
  FIXED_DEV_DOC_NAME,
  isFixedDevDocKind,
} from '@polaris/schema';
import {
  NOT_FOUND,
  replyBranch,
  replyFilter,
  replyProperties,
} from '@/shared/testing/fake-dev-doc-edits';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const CREATED_AT = '2026-12-20T00:00:00.000Z';
const NEW_HEAD = { createdAt: CREATED_AT, linksPending: false };

export function fakeRepository(
  alias: string,
  fullName: string,
): ProjectRepository {
  const [owner = '', name = ''] = fullName.split('/');
  return {
    id: crypto.randomUUID(),
    owner,
    name,
    fullName,
    alias,
    source: 'manual',
    createdAt: CREATED_AT,
  };
}

/** 가짜 문서마다 있는 본문 [사람용, AI용](트리 응답에는 없고 문서 머리 documents가 쓴다) */
const docVersions = new Map<string, [boolean, boolean]>();

export function fakeDoc(
  category: DevDocCategory,
  fileName: string,
  versions: {
    hasHuman?: boolean;
    hasAgent?: boolean;
    status?: DevDocStatus | null;
  } = {},
): DevDocTreeDoc {
  const id = crypto.randomUUID();
  docVersions.set(id, [versions.hasHuman ?? true, versions.hasAgent ?? false]);
  return {
    id,
    title: fileName,
    fileName,
    category,
    status: versions.status ?? null,
  };
}

export function fakeBranch(
  name: string,
  options: {
    repository?: ProjectRepository | null;
    docs?: DevDocTreeDoc[];
    archived?: boolean;
    /** 이름만 주면 id는 새로 만든다. 내 담당을 보려면 DevDocPerson으로 준다 */
    assignees?: (string | DevDocPerson)[];
  } = {},
): DevDocTreeBranch {
  const repository = options.repository ?? null;
  return {
    id: crypto.randomUUID(),
    name,
    slug: devBranchSlug(name),
    status: options.archived ? 'archived' : 'active',
    repository: repository && {
      id: repository.id,
      alias: repository.alias,
      fullName: repository.fullName,
    },
    assignees: (options.assignees ?? []).map((assignee) =>
      typeof assignee === 'string'
        ? { userId: crypto.randomUUID(), name: assignee }
        : assignee,
    ),
    createdAt: CREATED_AT,
    docs: options.docs ?? [],
  };
}

const DEV_PATH =
  /^\/workspaces\/[^/]+\/projects\/[^/]+\/(repositories|dev-branches|dev-docs|dev-doc-filter)(?:\/([^/?]+))?(?:\/(properties|assignees)(?:\/([^/?]+))?)?$/;
/** 앱이 새 문서에 붙이는 오늘 날짜와 같다 */
const TODAY = devDocDate(new Date());
const RESOURCE = {
  repositories: 'repositories',
  branches: 'dev-branches',
  docs: 'dev-docs',
  filter: 'dev-doc-filter',
} as const;
const PROPERTIES = 'properties';
const ASSIGNEES = 'assignees';
const TREE = 'tree';
const COMMON = 'common';
const CREATED = 201;
const NOT_HANDLED = undefined;

/** 개발 문서 API 한 프로젝트 분량의 메모리 저장소. 테스트가 처음 값을 넣고 호출로 바뀐다 */
export interface FakeDevDocs {
  /** 고정 4종 → 자유 문서(fakeCommonDocs로 채운다) */
  common: DevDocCommonDoc[];
  repositories: ProjectRepository[];
  branches: DevDocTreeBranch[];
  /** 저장한 트리 필터(없으면 기본값). PATCH로 바뀐다 */
  filter?: DevDocFilter;
  /** 문서별 태그(status는 트리 문서 행에 둔다) */
  tags?: Record<string, string[]>;
}

function branchRepository(
  store: FakeDevDocs,
  repositoryId: string | null | undefined,
) {
  const [only] = store.repositories;
  const id =
    repositoryId === undefined && store.repositories.length === 1
      ? only?.id
      : repositoryId;
  return store.repositories.find((repository) => repository.id === id) ?? null;
}

function addBranch(store: FakeDevDocs, body: CreateDevBranchInput) {
  const branch = fakeBranch(body.name, {
    repository: branchRepository(store, body.repositoryId),
    assignees: ['민석'],
  });
  store.branches.push(branch);
  return branch;
}

function fakeDocuments(docId: string): DevDocHead['documents'] {
  const [human, agent] = docVersions.get(docId) ?? [true, false];
  const id = (has: boolean) => (has ? crypto.randomUUID() : null);
  return { human: id(human), agent: id(agent), structured: null };
}

function head(branch: DevDocTreeBranch, doc: DevDocTreeDoc): DevDocHead {
  return {
    id: doc.id,
    kind: 'markdown',
    title: doc.title,
    fileName: doc.fileName,
    path: devDocPath({
      branchSlug: branch.slug,
      category: doc.category,
      fileName: doc.fileName,
    }),
    category: doc.category,
    date: TODAY,
    branch: {
      id: branch.id,
      name: branch.name,
      slug: branch.slug,
      status: branch.status,
    },
    repository: branch.repository,
    documents: fakeDocuments(doc.id),
    ...NEW_HEAD,
  };
}

/** 새 프로젝트처럼 고정 4종만 있는 공통 문서 묶음 */
export function fakeCommonDocs(): DevDocCommonDoc[] {
  return FIXED_DEV_DOC_KINDS.map((kind) => ({
    id: crypto.randomUUID(),
    kind,
    title: FIXED_DEV_DOC_NAME[kind],
    fileName: FIXED_DEV_DOC_NAME[kind],
    assigneeIds: [],
    status: null,
  }));
}

function commonHead(doc: DevDocCommonDoc): DevDocHead {
  const fixed = isFixedDevDocKind(doc.kind);
  const body = crypto.randomUUID();
  return {
    id: doc.id,
    kind: doc.kind,
    title: doc.title,
    fileName: doc.fileName,
    path: commonDevDocPath(doc.fileName),
    category: null,
    date: fixed ? null : TODAY,
    branch: null,
    repository: null,
    documents: {
      human: fixed ? null : body,
      agent: null,
      structured: fixed ? body : null,
    },
    ...NEW_HEAD,
  };
}

function addCommonDoc(
  store: FakeDevDocs,
  body: CreateCommonDevDocInput,
): DevDocHead {
  const doc: DevDocCommonDoc = {
    id: crypto.randomUUID(),
    kind: 'markdown',
    title: body.title,
    fileName: devDocBaseFileName(TODAY, body.title),
    assigneeIds: [],
    status: null,
  };
  store.common.push(doc);
  return commonHead(doc);
}

function addDoc(store: FakeDevDocs, body: CreateDevDocInput): DevDocHead {
  const branch =
    store.branches.find(({ id }) => id === body.branchId) ??
    addBranch(store, {
      name: body.branchName ?? '',
      repositoryId: body.repositoryId,
    });
  const doc = fakeDoc(body.category, devDocBaseFileName(TODAY, body.title));
  branch.docs.push({ ...doc, title: body.title });
  return head(branch, doc);
}

function findHead(store: FakeDevDocs, devDocId: string): DevDocHead | null {
  const common = store.common.find(({ id }) => id === devDocId);
  if (common) {
    return commonHead(common);
  }
  for (const branch of store.branches) {
    const doc = branch.docs.find(({ id }) => id === devDocId);
    if (doc) {
      return head(branch, doc);
    }
  }
  return null;
}

function replyDocs(
  store: FakeDevDocs,
  call: ApiCall,
  id: string | undefined,
  sub: string | undefined,
): ApiReply {
  if (call.method === HttpMethod.Post && id === COMMON) {
    return {
      status: CREATED,
      body: addCommonDoc(store, call.body as CreateCommonDevDocInput),
    };
  }
  if (call.method === HttpMethod.Post) {
    return {
      status: CREATED,
      body: addDoc(store, call.body as CreateDevDocInput),
    };
  }
  if (id === TREE) {
    return { body: store };
  }
  if (id !== undefined && sub === PROPERTIES) {
    return replyProperties(store, call, id);
  }
  const found = id === undefined ? null : findHead(store, id);
  return found ? { body: found } : NOT_FOUND;
}

/** /repositories · /dev-branches · /dev-docs · /dev-doc-filter 호출에 답한다. 다른 호출은 undefined */
export function replyDevDocs(
  store: FakeDevDocs,
  call: ApiCall,
): ApiReply | undefined {
  const [, resource, id, sub, subId] = DEV_PATH.exec(call.path) ?? [];
  const post = call.method === HttpMethod.Post;
  if (resource === RESOURCE.repositories && !post) {
    return { body: { items: store.repositories } };
  }
  if (resource === RESOURCE.branches) {
    if (id !== undefined) {
      return replyBranch(
        store,
        call,
        id,
        sub === ASSIGNEES ? subId : undefined,
      );
    }
    return post
      ? {
          status: CREATED,
          body: addBranch(store, call.body as CreateDevBranchInput),
        }
      : NOT_HANDLED;
  }
  if (resource === RESOURCE.filter) {
    return replyFilter(store, call);
  }
  return resource === RESOURCE.docs
    ? replyDocs(store, call, id, sub)
    : NOT_HANDLED;
}
