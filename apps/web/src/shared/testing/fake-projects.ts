import type { Project } from '@polaris/schema';
import { PlanningKind } from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import type { ApiCall, ApiReply } from '@/shared/testing/stub-api';

const CREATED_AT = '2026-12-10T00:00:00.000Z';
// 리뷰(2026-12-17): 따로 두던 404 상수를 shared/api-client의 HttpStatus로 바꿨다
const PROJECT_PATH =
  /^\/workspaces\/([^/]+)\/projects(?:\/([^/]+))?(\/planning-documents)?$/;

function project(key: string, name: string): Project {
  return {
    id: crypto.randomUUID(),
    key,
    name,
    agentDirectEdit: false,
    createdAt: CREATED_AT,
  };
}

/** 팀 slug → 프로젝트. 테스트마다 새로 만든다 */
export function fakeProjects(): Map<string, Project[]> {
  return new Map([
    [
      'polaris',
      [
        project('ATLAS', 'Polaris Atlas'),
        project('MIO', 'mio app'),
        project('WEB', '랜딩 사이트'),
      ],
    ],
    ['side', [project('TOY', '토이 프로젝트')]],
  ]);
}

const PLANNING_DOCUMENTS = {
  items: PlanningKind.options.map((kind) => ({
    id: crypto.randomUUID(),
    kind,
  })),
};

/** 읽기 전용 프로젝트 API: 목록 · 하나 · 기획 문서 */
export function readProjects(store: Map<string, Project[]>) {
  return (call: ApiCall): ApiReply => {
    const [, ws = '', key, documents] = PROJECT_PATH.exec(call.path) ?? [];
    const items = store.get(ws) ?? [];
    if (key === undefined) {
      return { body: { items } };
    }
    const found = items.find((item) => item.key === key);
    if (!found) {
      return {
        status: HttpStatus.NotFound,
        body: { code: 'request.not_found' },
      };
    }
    return { body: documents ? PLANNING_DOCUMENTS : found };
  };
}
