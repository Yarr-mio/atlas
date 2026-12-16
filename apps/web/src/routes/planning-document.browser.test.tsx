import { RouterProvider } from '@tanstack/react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { ConnectionStatus } from '@/shared/collab';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { OWNER_SHELL, renderAt, routerAt } from '@/routes/testing/render-route';

const collab = vi.hoisted(() => ({
  unsynced: 0,
  holdSync: false,
  waiting: [] as Array<() => void>,
  providers: [] as FakeProviderOptions[],
}));

interface FakeProviderOptions {
  document: Y.Doc;
  onSynced: (data: { state: boolean }) => void;
  onStatus: (data: { status: ConnectionStatus }) => void;
  onUnsyncedChanges: (data: { number: number }) => void;
}

/**
 * 서버 없이 문서 연결을 흉내 낸다. 저장 안 된 변경 수를 정해 보낼 수 있고, 받기를 멈춰 둘 수 있다.
 * 받은 문서에는 PRD · IA · 흐름 첫 내용을 넣어 둔다(종류마다 자기 부분만 읽는다)
 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const model = await import('@polaris/doc-model');
  class FakeProvider {
    readonly awareness = null;

    constructor(options: FakeProviderOptions) {
      const { document } = options;
      collab.providers.push(options);
      const sync = () => {
        model.ensureSchemaVersion(document);
        model.seedPrd(document, {
          product: '알림톡',
          author: '민석',
          writtenOn: '2026-12-15',
        });
        model.seedIa(document, '알림톡');
        model.seedFlow(document);
        options.onStatus({ status: original.WebSocketStatus.Connected });
        options.onSynced({ state: true });
      };
      if (collab.holdSync) {
        collab.waiting.push(sync);
      } else {
        queueMicrotask(sync);
      }
      const { unsynced } = collab;
      if (unsynced > 0) {
        queueMicrotask(() => options.onUnsyncedChanges({ number: unsynced }));
      }
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const releaseSync = () => {
  for (const sync of collab.waiting.splice(0)) {
    sync();
  }
};

const setStatus = (status: ConnectionStatus) => {
  for (const provider of collab.providers) {
    provider.onStatus({ status });
  }
};

const KIND_LABELS = ['PRD', 'IA', '정책 정의표', '사용자 흐름', '화면 설계'];
const PENDING_NOTICE = '이 문서의 편집 화면은 아직 준비 중입니다.';
/** 편집기가 붙은 종류(W04-03 PRD · W04-04 정책 정의표 · W05-01 IA · W05-02 사용자 흐름 · W07-04 화면 설계) */
const KINDS_WITH_EDITOR: ReadonlySet<string> = new Set([
  'PRD',
  'IA',
  '정책 정의표',
  '사용자 흐름',
  '화면 설계',
]);
const EMPTY_STORYBOARD = '아직 화면이 없습니다';

/** 종류마다 그 편집기에만 있는 것 */
const EDITOR_MARK: Readonly<Record<string, (screen: Locator) => Locator>> = {
  PRD: (screen) => screen.getByText('제품 요구사항 명세서'),
  IA: (screen) => screen.getByRole('group', { name: '알림톡 항목' }),
  '정책 정의표': (screen) =>
    screen.getByRole('heading', { name: '아직 정책 표가 없습니다' }),
  '사용자 흐름': (screen) => screen.getByRole('group', { name: '시작 단계' }),
  '화면 설계': (screen) =>
    screen.getByRole('heading', { name: EMPTY_STORYBOARD }),
};

beforeEach(() => {
  collab.unsynced = 0;
  collab.holdSync = false;
  collab.waiting = [];
  collab.providers = [];
  stubShellApi(OWNER_SHELL, readProjects(fakeProjects()));
});

describe('기획 문서 공통 틀 (C01 머리 · AC-PE-01)', () => {
  it('사이드바의 다섯 문서가 각각 열리고 머리에 종류 이름이 보인다. 만들기 · 지우기 버튼은 없다', async () => {
    const { screen } = await renderAt('/w/polaris/p/ATLAS/planning/prd');
    const nav = screen.getByRole('navigation', { name: '영역 목록' });
    await expect.element(nav.getByRole('link', { name: 'PRD' })).toBeVisible();
    expect(nav.getByRole('link').all()).toHaveLength(KIND_LABELS.length);
    expect(nav.getByRole('button').all()).toHaveLength(0);

    for (const label of KIND_LABELS) {
      await nav.getByRole('link', { name: label }).click();
      await expect
        .element(screen.getByRole('heading', { level: 1, name: label }))
        .toBeVisible();
      if (KINDS_WITH_EDITOR.has(label)) {
        expect(screen.getByText(PENDING_NOTICE).query()).toBeNull();
      } else {
        await expect.element(screen.getByText(PENDING_NOTICE)).toBeVisible();
      }
    }
  });

  it('종류를 바꾸면 그 종류의 편집기를 따로 받아 띄운다(PRD · IA · 정책 · 흐름, W04 브리핑 결정 10)', async () => {
    const { screen } = await renderAt('/w/polaris/p/ATLAS/planning/flow');
    const nav = screen.getByRole('navigation', { name: '영역 목록' });
    const labels = [...KINDS_WITH_EDITOR];
    for (const label of [...labels, labels[0]!]) {
      await nav.getByRole('link', { name: label }).click();
      await expect.element(EDITOR_MARK[label]!(screen.locator)).toBeVisible();
      for (const other of labels.filter((item) => item !== label)) {
        expect(EDITOR_MARK[other]!(screen.locator).query()).toBeNull();
      }
    }
  });

  it('저장 안 된 변경이 있으면 탭 닫기 · 새로고침에 브라우저 이탈 확인을 띄운다 (LB-6b)', async () => {
    collab.unsynced = 1;
    const { screen } = await renderAt('/w/polaris/p/ATLAS/planning/policy');
    await expect
      .element(screen.getByRole('heading', { level: 1, name: '정책 정의표' }))
      .toBeVisible();

    await expect
      .poll(() => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      })
      .toBe(true);
  });

  it('저장 안 된 변경이 없으면 이탈 확인이 없다', async () => {
    const { screen } = await renderAt('/w/polaris/p/ATLAS/planning/policy');
    await expect
      .element(screen.getByRole('heading', { level: 1, name: '정책 정의표' }))
      .toBeVisible();
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('화면 설계 보기 탭 (C-3 · 0절 주소)', () => {
  const SCREENS = '/w/polaris/p/ATLAS/planning/screens';

  it('스토리보드가 먼저 열리고, `디자인 캔버스` 탭을 누르면 주소가 ?view=canvas가 되며 캔버스가 열린다', async () => {
    const router = routerAt(SCREENS);
    const screen = await render(<RouterProvider router={router} />);
    const tabs = screen.getByRole('tablist', { name: '화면 설계 보기' });
    const storyboard = tabs.getByRole('tab', { name: '스토리보드' });
    const canvas = tabs.getByRole('tab', { name: '디자인 캔버스' });
    await expect.element(storyboard).toHaveAttribute('aria-selected', 'true');
    await expect
      .element(screen.getByRole('heading', { name: EMPTY_STORYBOARD }))
      .toBeVisible();

    await canvas.click();
    await expect.element(canvas).toHaveAttribute('aria-selected', 'true');
    expect(router.state.location.search).toEqual({ view: 'canvas' });
    await expect.element(screen.getByText('화면 0 · 레이어 0')).toBeVisible();
    expect(
      screen.getByRole('heading', { name: EMPTY_STORYBOARD }).query(),
    ).toBeNull();

    await storyboard.click();
    await expect
      .element(screen.getByRole('heading', { name: EMPTY_STORYBOARD }))
      .toBeVisible();
    expect(router.state.location.search).toEqual({});
  });

  it('?view=canvas로 바로 열면 디자인 캔버스가 열리고, 다른 문서에는 탭이 없다', async () => {
    const { screen } = await renderAt(`${SCREENS}?view=canvas`);
    await expect
      .element(screen.getByRole('tab', { name: '디자인 캔버스' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect.element(screen.getByText('화면 0 · 레이어 0')).toBeVisible();

    await screen
      .getByRole('navigation', { name: '영역 목록' })
      .getByRole('link', { name: 'IA' })
      .click();
    await expect
      .element(screen.getByRole('heading', { level: 1, name: 'IA' }))
      .toBeVisible();
    expect(screen.getByRole('tablist').query()).toBeNull();
  });
});

describe('문서 내용을 받는 동안 (C+10)', () => {
  const PLANNING = '/w/polaris/p/ATLAS/planning';
  const LOADING = '편집 화면을 불러오는 중입니다.';
  const EMPTY_POLICY = '아직 정책 표가 없습니다';
  const EMPTY_FLOW = '아래 도구 모음에서 단계를 골라 캔버스에 놓으세요';
  const SCREENS_SKELETON = '화면 설계를 불러오는 중';
  const GIVE_UP_TIMEOUT_MS = 3000;
  const SETTLE_MS = 500;

  const openHeld = async (path: string, heading: string) => {
    collab.holdSync = true;
    const rendered = await renderAt(path);
    await expect
      .element(
        rendered.screen.getByRole('heading', { level: 1, name: heading }),
      )
      .toBeVisible();
    return rendered;
  };

  it('정책 정의표: 받는 동안 빈 안내 없이 빈 캔버스, 0.5초 전엔 로딩 없음 · 넘으면 로딩, 받으면 빈 안내', async () => {
    const { screen } = await openHeld(`${PLANNING}/policy`, '정책 정의표');
    expect(screen.getByText(LOADING).query()).toBeNull();
    expect(
      screen.getByRole('heading', { name: EMPTY_POLICY }).query(),
    ).toBeNull();

    await expect.element(screen.getByText(LOADING)).toBeVisible();
    expect(
      screen.getByRole('heading', { name: EMPTY_POLICY }).query(),
    ).toBeNull();

    releaseSync();
    await expect
      .element(screen.getByRole('heading', { name: EMPTY_POLICY }))
      .toBeVisible();
    expect(screen.getByText(LOADING).query()).toBeNull();
  });

  it.each(['PRD', 'IA', '사용자 흐름'])(
    '%s: 받는 동안 빈 안내 없이 비어 있고 오래 걸리면 로딩, 받으면 내용이 보인다',
    async (label) => {
      const kind = { PRD: 'prd', IA: 'ia', '사용자 흐름': 'flow' }[label];
      const { screen } = await openHeld(`${PLANNING}/${kind}`, label);
      await expect.element(screen.getByText(LOADING)).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
      await expect.element(screen.getByText(LOADING)).toBeVisible();
      expect(screen.getByText(EMPTY_FLOW).query()).toBeNull();
      expect(EDITOR_MARK[label]!(screen.locator).query()).toBeNull();

      releaseSync();
      await expect.element(EDITOR_MARK[label]!(screen.locator)).toBeVisible();
      expect(screen.getByText(LOADING).query()).toBeNull();
    },
  );

  it('화면 설계 스토리보드: 받는 동안 스켈레톤, 받은 뒤 비었으면 빈 안내', async () => {
    const { screen } = await openHeld(`${PLANNING}/screens`, '화면 설계');
    await expect
      .element(screen.getByRole('status', { name: SCREENS_SKELETON }))
      .toBeVisible();
    expect(
      screen.getByRole('heading', { name: EMPTY_STORYBOARD }).query(),
    ).toBeNull();

    releaseSync();
    await expect
      .element(screen.getByRole('heading', { name: EMPTY_STORYBOARD }))
      .toBeVisible();
    expect(
      screen.getByRole('status', { name: SCREENS_SKELETON }).query(),
    ).toBeNull();
  });

  it('화면 설계 디자인 캔버스: 받는 동안 스켈레톤, 받은 뒤 비었으면 빈 안내', async () => {
    const { screen } = await openHeld(
      `${PLANNING}/screens?view=canvas`,
      '화면 설계',
    );
    await expect
      .element(screen.getByRole('status', { name: SCREENS_SKELETON }))
      .toBeVisible();
    expect(screen.getByText('아직 프레임이 없습니다').query()).toBeNull();

    releaseSync();
    await expect
      .element(screen.getByText('아직 프레임이 없습니다'))
      .toBeVisible();
  });

  it('한 번 받은 뒤 다시 연결 중이면 내용을 그대로 보인다', async () => {
    const { screen } = await renderAt(`${PLANNING}/flow`);
    const start = EDITOR_MARK['사용자 흐름']!(screen.locator);
    await expect.element(start).toBeVisible();

    setStatus(ConnectionStatus.Disconnected);
    setStatus(ConnectionStatus.Connecting);
    await expect.element(start).toBeVisible();
    expect(screen.getByText(LOADING).query()).toBeNull();
  });

  it('받기 전에 연결이 끊기면 끊김 토스트와 같은 시간 뒤 편집기를 보인다(로딩에 갇히지 않음)', async () => {
    const { screen } = await openHeld(`${PLANNING}/policy`, '정책 정의표');
    setStatus(ConnectionStatus.Disconnected);
    await expect
      .element(screen.getByRole('heading', { name: EMPTY_POLICY }), {
        timeout: GIVE_UP_TIMEOUT_MS,
      })
      .toBeVisible();
  });
});
