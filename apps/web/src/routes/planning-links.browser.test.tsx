import { checkDocument, projectDocument } from '@polaris/doc-model';
import {
  AnchorKind,
  type LinkTarget,
  type LinkTargetRef,
} from '@polaris/schema';
import { focusManager } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { HttpStatus } from '@/shared/api-client';
import { HttpMethod } from '@/shared/testing/stub-api';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const FR_1 = '00000000-0000-4000-8000-000000000001';
const FR_2 = '00000000-0000-4000-8000-000000000002';
const POLICY_DOC = '00000000-0000-4000-8000-0000000000bb';
const POLICY_ROW = '00000000-0000-4000-8000-0000000000cc';
const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';

const collab = vi.hoisted(() => ({ docs: new Map<string, Y.Doc>() }));

interface FakeProviderOptions {
  name: string;
  document: Y.Doc;
  onSynced: (data: { state: boolean }) => void;
  onStatus: (data: { status: string }) => void;
}

/** 서버 없이 문서 연결을 흉내 낸다. 받은 문서에는 PRD와 FR-01 · FR-02를 넣어 둔다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const model = await import('@polaris/doc-model');
  class FakeProvider {
    readonly awareness = null;

    constructor(options: FakeProviderOptions) {
      const { document } = options;
      collab.docs.set(options.name, document);
      queueMicrotask(() => {
        model.ensureSchemaVersion(document);
        model.seedPrd(document, {
          product: '알림톡',
          author: '민석',
          writtenOn: '2026-12-17',
        });
        for (const [id, title] of [
          [FR_1, '공고 저장'],
          [FR_2, '저장 취소'],
        ] as const) {
          model.addPrdRow(document, 'functional', undefined, () => id);
          model.setPrdCell(document, { rowId: id, column: 'title' }, title);
        }
        options.onStatus({ status: original.WebSocketStatus.Connected });
        options.onSynced({ state: true });
      });
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const POLICY: LinkTarget = {
  documentId: POLICY_DOC,
  itemKey: POLICY_ROW,
  documentKind: 'policy',
  kind: 'policy_row',
  label: '회원 보관',
  code: 'REQ-SV-011',
  deleted: false,
};

/** 서버 투영을 흉내 낸다: 지금 PRD Y.Doc의 FR anchor + 정책 행 하나 */
function projectedTargets(): LinkTarget[] {
  const fromPrd = [...collab.docs].flatMap(([documentId, doc]) => {
    const check = checkDocument(doc, 'prd');
    return !check.ok
      ? []
      : projectDocument(check.content, 'prd')
          .anchors.filter(
            (anchor) => anchor.kind === AnchorKind.enum.requirement,
          )
          .map((anchor) => ({
            documentId,
            itemKey: anchor.itemKey,
            documentKind: 'prd' as const,
            kind: anchor.kind,
            label: anchor.label,
            code: anchor.code,
            deleted: anchor.deleted,
          }));
  });
  return [...fromPrd, POLICY];
}

const LINK_TARGETS = /\/link-targets(\/lookup)?(?:\?(.*))?$/;

function replyLinkTargets(path: string, body: unknown) {
  const [, lookup, query = ''] = LINK_TARGETS.exec(path) ?? [];
  const targets = projectedTargets();
  if (lookup) {
    const { items } = body as { items: LinkTargetRef[] };
    return {
      body: {
        items: targets.filter((target) =>
          items.some(
            (ref) =>
              ref.documentId === target.documentId &&
              ref.itemKey === target.itemKey,
          ),
        ),
      },
    };
  }
  const q = new URLSearchParams(query).get('q') ?? '';
  return {
    body: {
      items: targets.filter(
        (target) =>
          !target.deleted &&
          (target.label.includes(q) || (target.code ?? '').includes(q)),
      ),
    },
  };
}

const projects = readProjects(fakeProjects());

const LINK_REVIEWS = /\/link-reviews(\/acknowledge)?/;
/** 서버 "바뀜" 판정 흉내: 덮어쓴 정책 행 → FR-01 배지 하나, 확인하면 사라진다 */
const reviews = { pending: false };
const REVIEW = {
  linkIds: ['00000000-0000-4000-8000-0000000000dd'],
  itemKey: FR_1,
  reason: 'csv_overwrite',
  changed: POLICY,
};

function replyLinkReviews(path: string) {
  if (LINK_REVIEWS.exec(path)?.[1]) {
    reviews.pending = false;
    return { status: HttpStatus.NoContent };
  }
  return { body: { items: reviews.pending ? [REVIEW] : [] } };
}

beforeEach(() => {
  collab.docs.clear();
  reviews.pending = false;
  stubShellApi(OWNER_SHELL, (call) => {
    if (LINK_REVIEWS.test(call.path)) {
      return replyLinkReviews(call.path);
    }
    return LINK_TARGETS.test(call.path) &&
      (call.method === HttpMethod.Get || call.method === HttpMethod.Post)
      ? replyLinkTargets(call.path, call.body)
      : projects(call);
  });
});

const PRD = '/w/polaris/p/ATLAS/planning/prd';

/** 투영이 바뀐 뒤 SSE projection 무효화처럼 다시 읽게 한다 */
function refetchProjection() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

async function openFr1() {
  const opened = await renderAt(`${PRD}?anchor=${FR_1}`);
  const panel = opened.screen.getByRole('complementary', {
    name: '연결된 항목',
  });
  await expect.element(panel.getByText('FR-01 · 공고 저장')).toBeVisible();
  return { ...opened, panel };
}

describe('FR 주소 열기 (AC-PE-02 · C-6)', () => {
  it('?anchor=<FR>로 열면 그 FR이 선택돼 연결 패널이 열리고, 주소에서 빠진다', async () => {
    const { screen, router } = await openFr1();
    const table = screen.getByRole('table', { name: '기능 요구사항' });
    await expect
      .element(table.getByRole('button', { name: '연결' }).first())
      .toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => router.state.location.search).toEqual({});
  });

  it('지운 · 없는 항목 주소면 문서를 열고 "삭제된 항목입니다"', async () => {
    const { screen } = await renderAt(`${PRD}?anchor=${POLICY_ROW}`);
    await expect.element(screen.getByText('삭제된 항목입니다')).toBeVisible();
    await expect
      .element(screen.getByText('제품 요구사항 명세서'))
      .toBeVisible();
  });
});

describe('PRD 요구사항 연결 패널 (AC-PE-09 · TR-1 · TR-2)', () => {
  it('정책 · FR을 찾아 잇고, 누르면 그 항목으로 가서 고르며, ×로 해제한다', async () => {
    const { screen, panel, router } = await openFr1();
    await expect
      .element(panel.getByText('연결된 항목이 없습니다'))
      .toBeVisible();

    await panel.getByRole('button', { name: '연결 추가' }).click();
    await panel
      .getByRole('textbox', { name: '이름이나 코드 검색' })
      .fill('회원');
    await panel
      .getByRole('list', { name: '연결 후보' })
      .getByRole('button', { name: /회원 보관/ })
      .click();
    const list = panel.getByRole('list', { name: '연결된 항목 목록' });
    const policy = list.getByRole('link', { name: 'REQ-SV-011 · 회원 보관' });
    await expect.element(policy).toBeVisible();
    await expect
      .element(policy)
      .toHaveAttribute(
        'href',
        expect.stringContaining(`policy?anchor=${POLICY_ROW}`),
      );
    await expect.element(list.getByText('정책')).toBeVisible();

    await panel.getByRole('button', { name: '연결 추가' }).click();
    await panel
      .getByRole('textbox', { name: '이름이나 코드 검색' })
      .fill('FR-0');
    const candidates = panel.getByRole('list', { name: '연결 후보' });
    await expect
      .element(candidates.getByRole('button', { name: /공고 저장/ }))
      .not.toBeInTheDocument();
    await candidates.getByRole('button', { name: /저장 취소/ }).click();
    await list.getByRole('link', { name: 'FR-02 · 저장 취소' }).click();
    await expect.element(panel.getByText('FR-02 · 저장 취소')).toBeVisible();
    await expect.poll(() => router.state.location.search).toEqual({});

    const table = screen.getByRole('table', { name: '기능 요구사항' });
    await table.getByRole('button', { name: '연결' }).first().click();
    await panel
      .getByRole('button', { name: 'REQ-SV-011 · 회원 보관 연결 해제' })
      .click();
    await expect.element(policy).not.toBeInTheDocument();
    await expect
      .element(list.getByRole('link', { name: 'FR-02 · 저장 취소' }))
      .toBeVisible();
  });

  it('A→B→A 순환을 만들고 따라가도 화면이 멈추지 않는다 (TR-1a)', async () => {
    const { panel } = await openFr1();
    const follow = async (search: string, pick: RegExp, name: string) => {
      await panel.getByRole('button', { name: '연결 추가' }).click();
      await panel
        .getByRole('textbox', { name: '이름이나 코드 검색' })
        .fill(search);
      await panel
        .getByRole('list', { name: '연결 후보' })
        .getByRole('button', { name: pick })
        .click();
      await panel.getByRole('link', { name }).click();
    };
    await follow('FR-02', /저장 취소/, 'FR-02 · 저장 취소');
    await expect.element(panel.getByText('FR-02 · 저장 취소')).toBeVisible();
    await follow('FR-01', /공고 저장/, 'FR-01 · 공고 저장');
    await expect.element(panel.getByText('FR-01 · 공고 저장')).toBeVisible();
    await panel.getByRole('link', { name: 'FR-02 · 저장 취소' }).click();
    await expect.element(panel.getByText('FR-02 · 저장 취소')).toBeVisible();
  });
});

describe('삭제된 대상 (AC-PE-10 · TR-5)', () => {
  it('대상을 지우면 "삭제된 항목" + 마지막 이름 · 코드, ⌘Z로 돌아오고, 새 대상을 지정할 수 있다', async () => {
    const { screen, panel } = await openFr1();
    await panel.getByRole('button', { name: '연결 추가' }).click();
    await panel
      .getByRole('textbox', { name: '이름이나 코드 검색' })
      .fill('FR-02');
    await panel
      .getByRole('list', { name: '연결 후보' })
      .getByRole('button', { name: /저장 취소/ })
      .click();
    const list = panel.getByRole('list', { name: '연결된 항목 목록' });
    await expect
      .element(list.getByRole('link', { name: 'FR-02 · 저장 취소' }))
      .toBeVisible();

    const table = screen.getByRole('table', { name: '기능 요구사항' });
    await table.getByRole('button', { name: '2행 삭제' }).click();
    await screen.getByRole('button', { name: '삭제' }).click();
    refetchProjection();
    await expect.element(list.getByText('삭제된 항목')).toBeVisible();
    await expect.element(list.getByText('FR-02 · 저장 취소')).toBeVisible();

    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    refetchProjection();
    await expect
      .element(list.getByRole('link', { name: 'FR-02 · 저장 취소' }))
      .toBeVisible();

    await table.getByRole('button', { name: '2행 삭제' }).click();
    await screen.getByRole('button', { name: '삭제' }).click();
    refetchProjection();
    await list.getByRole('button', { name: '대상 바꾸기' }).click();
    await panel
      .getByRole('textbox', { name: '이름이나 코드 검색' })
      .fill('회원');
    await panel
      .getByRole('list', { name: '연결 후보' })
      .getByRole('button', { name: /회원 보관/ })
      .click();
    await expect
      .element(list.getByRole('link', { name: 'REQ-SV-011 · 회원 보관' }))
      .toBeVisible();
    await expect.element(list.getByText('삭제된 항목')).not.toBeInTheDocument();
  });
});

describe('CSV 덮어쓰기 "바뀜" 배지 (TR-7 ② · POL-10 · AC-PE-15)', () => {
  it('덮어쓴 정책 행에 연결된 FR에 "바뀜"이 뜨고 `확인함`으로 지운다', async () => {
    reviews.pending = true;
    const { panel } = await openFr1();
    const changed = panel.getByRole('list', { name: '바뀐 연결' });
    await expect.element(changed.getByText('바뀜')).toBeVisible();
    await expect
      .element(changed.getByRole('link', { name: /REQ-SV-011/ }))
      .toBeVisible();
    await changed.getByRole('button', { name: /바뀜 확인함/ }).click();
    await expect.element(changed).not.toBeInTheDocument();
    expect(reviews.pending).toBe(false);
  });
});
