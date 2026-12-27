import type { QaBugLink } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useViewport } from '@/shared/testing/viewport';
import { bugDetail, DOC_ID, stubBugDetail } from '@/routes/testing/qa-bug-stub';
import { PROJECT_PATH } from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';

const BUG_URL = `${PROJECT_PATH}/qa/bugs/BUG-12`;
const PR_URL = 'https://github.com/polaris/atlas/pull/7';
const uuid = (seq: number) => `0193f6b0-0000-7000-8000-00000000020${seq}`;
const BRANCH_ID = uuid(9);

function planning(
  seq: number,
  label: string,
  documentKind: Extract<QaBugLink, { kind: 'planning' }>['documentKind'],
): QaBugLink {
  return {
    kind: 'planning',
    id: uuid(seq),
    deleted: documentKind === null,
    label,
    documentId: uuid(8),
    itemKey: uuid(seq),
    documentKind,
  };
}

const LINKS: QaBugLink[] = [
  planning(1, 'FR-01 · 캐릭터 선택', 'prd'),
  planning(2, 'SJ-01 · 웹 상세', 'screens'),
  {
    kind: 'dev_doc',
    id: uuid(3),
    deleted: false,
    label: '배포 체크리스트',
    devDocId: DOC_ID,
  },
  {
    kind: 'branch',
    id: uuid(4),
    deleted: false,
    label: 'feat/login',
    devBranchId: BRANCH_ID,
  },
  {
    kind: 'github_pr',
    id: uuid(5),
    deleted: false,
    label: 'polaris/atlas#7',
    url: PR_URL,
  },
  planning(6, 'FR-02 · 지운 항목', null),
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('버그 상세의 연결 칩', () => {
  useViewport({ width: 1280, height: 800 });

  async function open() {
    stubBugDetail(bugDetail({ links: LINKS }), (item) => item);
    return renderAt(BUG_URL);
  }

  it('종류마다 자기 화면으로 이어지고 PR만 새 탭으로 연다', async () => {
    const { screen } = await open();
    const chip = (name: string) => screen.getByRole('link', { name });
    for (const [name, href] of [
      ['FR-01 · 캐릭터 선택', `/planning/prd?anchor=${uuid(1)}`],
      ['SJ-01 · 웹 상세', `/planning/screens?anchor=${uuid(2)}`],
      ['배포 체크리스트', `/docs/${DOC_ID}`],
      ['feat/login', `/docs?branchId=${BRANCH_ID}`],
    ] as const) {
      await expect
        .element(chip(name))
        .toHaveAttribute('href', `${PROJECT_PATH}${href}`);
      await expect.element(chip(name)).not.toHaveAttribute('target');
    }
    const pr = chip('polaris/atlas#7');
    await expect.element(pr).toHaveAttribute('href', PR_URL);
    await expect.element(pr).toHaveAttribute('target', '_blank');
  });

  it('브랜치 칩을 누르면 개발 문서 화면으로 옮긴다', async () => {
    const { screen, router } = await open();
    await screen.getByRole('link', { name: 'feat/login' }).click();
    await vi.waitFor(() =>
      expect(router.state.location.href).toBe(
        `${PROJECT_PATH}/docs?branchId=${BRANCH_ID}`,
      ),
    );
  });

  it('지워진 대상은 링크 없이 삭제됨으로 보인다', async () => {
    const { screen } = await open();
    await expect.element(screen.getByText('FR-02 · 지운 항목')).toBeVisible();
    await expect.element(screen.getByText('삭제됨')).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'FR-02 · 지운 항목' }))
      .not.toBeInTheDocument();
  });
});
