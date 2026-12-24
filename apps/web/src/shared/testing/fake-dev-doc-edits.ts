import type {
  DevDocProperties,
  DevDocTreeBranch,
  DevDocTreeDoc,
  UpdateDevBranchInput,
  UpdateDevDocFilterInput,
  UpdateDevDocPropertiesInput,
} from '@polaris/schema';
import {
  applyDevDocFilterChange,
  DEFAULT_DEV_DOC_FILTER,
  devDocDate,
} from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import type { FakeDevDocs } from '@/shared/testing/fake-dev-docs';
import { commonProperties } from '@/shared/testing/fake-common-docs';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

/** 개발 문서 속성 · 폴더 메뉴 · 트리 필터(W11-03) 호출 답 */

/** 앱이 새 문서에 붙이는 오늘 날짜와 같다 */
const TODAY = devDocDate(new Date());
const NO_CONTENT = 204;

function findDoc(store: FakeDevDocs, devDocId: string) {
  for (const branch of store.branches) {
    const doc = branch.docs.find(({ id }) => id === devDocId);
    if (doc) {
      return { branch, doc };
    }
  }
  return null;
}

function properties(
  store: FakeDevDocs,
  branch: DevDocTreeBranch,
  doc: DevDocTreeDoc,
): DevDocProperties {
  return {
    devDocId: doc.id,
    kind: 'markdown',
    repository: branch.repository,
    branch: {
      id: branch.id,
      name: branch.name,
      slug: branch.slug,
      status: branch.status,
    },
    category: doc.category,
    date: TODAY,
    statusApplies: true,
    status: doc.status,
    tags: store.tags?.[doc.id] ?? [],
    assignees: { scope: 'folder', people: branch.assignees },
  };
}

export const NOT_FOUND: ApiReply = {
  status: HttpStatus.NotFound,
  body: { code: 'request.not_found' },
};

export function replyProperties(
  store: FakeDevDocs,
  call: ApiCall,
  id: string,
): ApiReply {
  const found = findDoc(store, id);
  const common = store.common.find((doc) => doc.id === id);
  if (common) {
    return { body: commonProperties(common) };
  }
  if (!found) {
    return NOT_FOUND;
  }
  if (call.method === HttpMethod.Patch) {
    const body = call.body as UpdateDevDocPropertiesInput;
    if (body.status !== undefined) {
      found.doc.status = body.status;
    }
    if (body.tags !== undefined) {
      store.tags = { ...store.tags, [id]: body.tags };
    }
  }
  return { body: properties(store, found.branch, found.doc) };
}

/** 폴더 보관 · 담당. 담당은 이름을 알 수 없어 id를 이름으로 쓴다 */
export function replyBranch(
  store: FakeDevDocs,
  call: ApiCall,
  id: string,
  userId: string | undefined,
): ApiReply {
  const branch = store.branches.find((item) => item.id === id);
  if (!branch) {
    return NOT_FOUND;
  }
  if (call.method === HttpMethod.Patch) {
    branch.status = (call.body as UpdateDevBranchInput).status;
    return { body: branch };
  }
  if (userId !== undefined && call.method === HttpMethod.Delete) {
    branch.assignees = branch.assignees.filter(
      (person) => person.userId !== userId,
    );
  } else if (
    userId !== undefined &&
    !branch.assignees.some((person) => person.userId === userId)
  ) {
    branch.assignees.push({ userId, name: userId });
  }
  return { status: NO_CONTENT };
}

export function replyFilter(store: FakeDevDocs, call: ApiCall): ApiReply {
  if (call.method === HttpMethod.Patch) {
    store.filter = applyDevDocFilterChange(
      store.filter ?? DEFAULT_DEV_DOC_FILTER,
      call.body as UpdateDevDocFilterInput,
    );
  }
  return { body: store.filter ?? DEFAULT_DEV_DOC_FILTER };
}
