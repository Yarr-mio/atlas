import {
  checkDocument,
  projectDocument,
  selectLinks,
} from '@polaris/doc-model';
import {
  AnchorKind,
  type LinkIncoming,
  type LinkReview,
  type LinkTarget,
  type LinkTargetRef,
  PlanningKind,
} from '@polaris/schema';
import type { Locator } from 'vitest/browser';
import { DOC, store } from '@/editors/links/testing/planning-hub';
import { replyDevHub } from '@/editors/links/testing/planning-hub-dev';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { HttpStatus } from '@/shared/api-client';
import { HttpMethod } from '@/shared/testing/stub-api';

const INCOMING = 'incoming';
const LINK_TARGETS = /\/link-targets(?:\/(lookup|incoming))?(?:\?(.*))?$/;
const PLANNING_DOCUMENTS = /\/projects\/ATLAS\/planning-documents$/;
const LINK_REVIEWS = /\/link-reviews(\/acknowledge)?(?:\?documentId=(.*))?$/;

/** 서버가 줄 "바뀜" 배지(W08-04). stubPlanningHub가 비우고 테스트가 채운다 */
let reviews: LinkReview[] = [];

export function setLinkReviews(next: readonly LinkReview[]): void {
  reviews = [...next];
}

/** 배지 묻기(그 문서 항목만) · `확인함`(그 연결의 배지를 지운다) */
function replyLinkReviews(path: string, body: unknown) {
  const [, acknowledge, documentId = ''] = LINK_REVIEWS.exec(path) ?? [];
  if (acknowledge) {
    const { linkIds } = body as { linkIds: string[] };
    reviews = reviews.filter(
      (review) => !linkIds.includes(review.linkIds[0] ?? ''),
    );
    return { status: HttpStatus.NoContent };
  }
  const items = projectedTargets()
    .filter((target) => target.documentId === documentId)
    .flatMap((target) =>
      reviews.filter((review) => review.itemKey === target.itemKey),
    );
  return { body: { items } };
}

/** 서버 투영을 흉내 낸다: 저장된 다섯 문서의 anchor(절은 뺀다) */
function projectedTargets(): LinkTarget[] {
  return PlanningKind.options.flatMap((kind) => {
    const check = checkDocument(store(kind), kind);
    if (!check.ok) {
      return [];
    }
    return projectDocument(check.content, kind)
      .anchors.filter((anchor) => anchor.kind !== AnchorKind.enum.section)
      .map((anchor) => ({
        documentId: DOC[kind],
        itemKey: anchor.itemKey,
        documentKind: kind,
        kind: anchor.kind,
        label: anchor.label,
        code: anchor.code,
        deleted: anchor.deleted,
      }));
  });
}

const sameRef = (ref: LinkTargetRef, target: LinkTargetRef) =>
  ref.documentId === target.documentId && ref.itemKey === target.itemKey;

/** 그 항목들로 들어온 추적 연결(투영된 link 표를 흉내 낸다). 지운 출발 항목은 deleted로 온다 */
function incomingOf(refs: readonly LinkTargetRef[]): LinkIncoming[] {
  const targets = projectedTargets();
  return PlanningKind.options.flatMap((kind) =>
    selectLinks(store(kind)).flatMap((link) => {
      const target = refs.find((ref) =>
        sameRef(ref, {
          documentId: link.targetDocument,
          itemKey: link.targetItem,
        }),
      );
      const source = targets.find(
        (candidate) =>
          candidate.documentId === DOC[kind] &&
          candidate.itemKey === link.source,
      );
      return target && source ? [{ target, source }] : [];
    }),
  );
}

function replyLinkTargets(path: string, body: unknown) {
  const [, action, query = ''] = LINK_TARGETS.exec(path) ?? [];
  const targets = projectedTargets();
  if (action) {
    const { items } = body as { items: LinkTargetRef[] };
    return {
      body: {
        items:
          action === INCOMING
            ? incomingOf(items)
            : targets.filter((target) =>
                items.some((ref) => sameRef(ref, target)),
              ),
      },
    };
  }
  const params = new URLSearchParams(query);
  const q = params.get('q') ?? '';
  const kind = params.get('kind');
  return {
    body: {
      items: targets.filter(
        (target) =>
          !target.deleted &&
          (kind === null || target.kind === kind) &&
          (target.label.includes(q) || (target.code ?? '').includes(q)),
      ),
    },
  };
}

/** 셸 · 프로젝트 API에 기획 문서 목록(고정 id)과 연결 대상(투영 흉내) · 개발 연결 API를 더해 답한다. 부른 요청 목록을 돌려준다 */
export function stubPlanningHub(shell: FakeShell | null) {
  const projects = readProjects(fakeProjects());
  reviews = [];
  return stubShellApi(shell, (call) => {
    const dev = replyDevHub(call);
    if (dev) {
      return dev;
    }
    if (LINK_REVIEWS.test(call.path)) {
      return replyLinkReviews(call.path, call.body);
    }
    if (PLANNING_DOCUMENTS.test(call.path)) {
      return {
        body: {
          items: PlanningKind.options.map((kind) => ({ id: DOC[kind], kind })),
        },
      };
    }
    return LINK_TARGETS.test(call.path) &&
      (call.method === HttpMethod.Get || call.method === HttpMethod.Post)
      ? replyLinkTargets(call.path, call.body)
      : projects(call);
  });
}

export type Scope = Pick<Locator, 'getByRole'>;

/** 연결 절이 든 오른쪽 패널(IA 항목 · 정책 행 · 흐름 단계) */
export const relatedPanel = (screen: Scope) =>
  screen.getByRole('complementary', { name: '관련 요구사항 · 정책' });

/** PRD 요구사항 연결 패널 */
export const requirementPanel = (screen: Scope) =>
  screen.getByRole('complementary', { name: '연결된 항목' });

/** `＋ 연결 추가` → 검색 → 후보 고르기 */
export async function addLink(panel: Locator, search: string, pick: RegExp) {
  await panel.getByRole('button', { name: '연결 추가' }).click();
  await panel.getByRole('textbox', { name: '이름이나 코드 검색' }).fill(search);
  await panel
    .getByRole('list', { name: '연결 후보' })
    .getByRole('button', { name: pick })
    .click();
}

export const linkList = (panel: Locator) =>
  panel.getByRole('list', { name: '연결된 항목 목록' });
