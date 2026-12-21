import type {
  CreateCommonDevDocInput,
  CreateDevBranchInput,
  CreateDevDocInput,
  DevDocCategory,
  DevDocCommonDoc,
  DevDocHead,
  DevDocTreeBranch,
  DevDocTreeDoc,
  ProjectRepository,
} from '@polaris/schema';
import {
  commonDevDocPath,
  devBranchSlug,
  devDocBaseFileName,
  devDocPath,
  FIXED_DEV_DOC_KINDS,
  FIXED_DEV_DOC_NAME,
  isFixedDevDocKind,
} from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const CREATED_AT = '2026-12-20T00:00:00.000Z';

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

export function fakeDoc(
  category: DevDocCategory,
  fileName: string,
  versions: { hasHuman?: boolean; hasAgent?: boolean } = {},
): DevDocTreeDoc {
  return {
    id: crypto.randomUUID(),
    title: fileName,
    fileName,
    category,
    hasHuman: versions.hasHuman ?? true,
    hasAgent: versions.hasAgent ?? false,
  };
}

export function fakeBranch(
  name: string,
  options: {
    repository?: ProjectRepository | null;
    docs?: DevDocTreeDoc[];
    archived?: boolean;
    assignees?: string[];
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
    assignees: (options.assignees ?? []).map((assignee) => ({
      userId: crypto.randomUUID(),
      name: assignee,
    })),
    createdAt: CREATED_AT,
    docs: options.docs ?? [],
  };
}

const DEV_PATH =
  /^\/workspaces\/[^/]+\/projects\/[^/]+\/(repositories|dev-branches|dev-docs)(?:\/([^/?]+))?$/;
const TODAY = '2026-12-22';
const RESOURCE = {
  repositories: 'repositories',
  branches: 'dev-branches',
  docs: 'dev-docs',
} as const;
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
    documents: { human: crypto.randomUUID(), agent: null, structured: null },
    createdAt: CREATED_AT,
  };
}

/** 새 프로젝트처럼 고정 4종만 있는 공통 문서 묶음 */
export function fakeCommonDocs(): DevDocCommonDoc[] {
  return FIXED_DEV_DOC_KINDS.map((kind) => ({
    id: crypto.randomUUID(),
    kind,
    title: FIXED_DEV_DOC_NAME[kind],
    fileName: FIXED_DEV_DOC_NAME[kind],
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
    createdAt: CREATED_AT,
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
  const found = id === undefined ? null : findHead(store, id);
  return found
    ? { body: found }
    : { status: HttpStatus.NotFound, body: { code: 'request.not_found' } };
}

/** /repositories · /dev-branches · /dev-docs 호출에 답한다. 다른 호출은 undefined */
export function replyDevDocs(
  store: FakeDevDocs,
  call: ApiCall,
): ApiReply | undefined {
  const [, resource, id] = DEV_PATH.exec(call.path) ?? [];
  const post = call.method === HttpMethod.Post;
  if (resource === RESOURCE.repositories && !post) {
    return { body: { items: store.repositories } };
  }
  if (resource === RESOURCE.branches && post) {
    return {
      status: CREATED,
      body: addBranch(store, call.body as CreateDevBranchInput),
    };
  }
  return resource === RESOURCE.docs ? replyDocs(store, call, id) : NOT_HANDLED;
}
