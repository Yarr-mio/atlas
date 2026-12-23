import { ErrorCode, type PlanningKind, SseEntity } from '@polaris/schema';
import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { DOC, seedStores } from '@/editors/links/testing/planning-hub';
import { stubPlanningHub } from '@/editors/links/testing/planning-hub-api';
import {
  MEMBERS_FAKE,
  resetDevHub,
} from '@/editors/links/testing/planning-hub-dev';
import {
  holdOwnerChanges,
  planningOwners,
} from '@/editors/links/testing/planning-hub-owners';
import {
  OWNER_SHELL,
  renderAt,
  type routerAt,
} from '@/routes/testing/render-route';
import { captureEvents } from '@/shared/testing/capture-events';
import type { ApiCall } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

/** 서버 없이 문서 연결을 흉내 낸다: 저장된 다섯 문서와 주고받는다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const { hubProvider } = await import('@/editors/links/testing/planning-hub');
  return {
    ...original,
    HocuspocusProvider: hubProvider(original.WebSocketStatus.Connected),
  };
});

const VIEWPORT = { width: 1440, height: 900 };
/** 버전 줄이 없는지 본다(태그가 없는 문서) */
const VERSION_TEXT = /^v\d/;
const planningPath = (kind: PlanningKind) =>
  `/w/polaris/p/ATLAS/planning/${kind}`;
const [CREATOR, TEAMMATE] = MEMBERS_FAKE;
const REJECTED = {
  status: 400,
  body: {
    code: ErrorCode.PlanningOwnerNotMember,
    detail: '팀원만 기획 담당으로 지정할 수 있습니다.',
  },
};

let calls: ApiCall[];
let events: ReturnType<typeof captureEvents>;

beforeEach(() => {
  seedStores();
  resetDevHub();
  events = captureEvents();
  calls = stubPlanningHub(OWNER_SHELL);
});

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const pill = (name: string) =>
  page.getByRole('button', { name: `담당 ${name}`, exact: true });
const picker = () => page.getByRole('listbox', { name: '기획 담당 고르기' });
const option = (name: string) =>
  picker().getByRole('option', { name: new RegExp(name) });

async function changeTo(from: string, to: string) {
  await pill(from).click();
  await option(to).click();
}

const moveTo = (router: ReturnType<typeof routerAt>, kind: PlanningKind) =>
  router.navigate({
    to: '/w/$ws/p/$projectKey/planning/$kind',
    params: { ws: 'polaris', projectKey: 'ATLAS', kind },
  });

/** 담당 저장 요청이 간 문서 id */
const savedDocuments = () =>
  calls.flatMap(({ path }) => {
    const id = /\/planning-documents\/([^/]+)\/owner$/.exec(path)?.[1];
    return id === undefined ? [] : [id];
  });

const ownerName = (kind: 'prd' | 'policy') => planningOwners.get(kind)?.name;

describe('문서 머리의 기획 담당 (C-4 · CD-2)', () => {
  useViewport(VIEWPORT);

  it('태그가 없는 문서에도 보이고, 누르면 팀원 고르기에서 바꾼다. 담당 해제는 없다', async () => {
    await renderAt(planningPath('prd'));
    await expect.element(pill(CREATOR.name)).toBeVisible();
    expect(page.getByText(VERSION_TEXT).query()).toBeNull();

    await pill(CREATOR.name).click();
    await expect
      .element(option(CREATOR.name))
      .toHaveAttribute('aria-selected', 'true');
    expect(option('담당 해제').query()).toBeNull();
    await option(TEAMMATE.name).click();
    await expect.element(pill(TEAMMATE.name)).toBeVisible();
    await expect.poll(() => ownerName('prd')).toBe(TEAMMATE.name);
    expect(ownerName('policy')).toBe(CREATOR.name);
  });

  it('지금 담당을 다시 고르면 저장하지 않는다', async () => {
    await renderAt(planningPath('prd'));
    await changeTo(CREATOR.name, CREATOR.name);
    await expect.element(picker()).not.toBeInTheDocument();
    expect(savedDocuments()).toEqual([]);
  });

  it('담당이 팀에서 빠지면 다른 사람 화면에도 바로 `담당 없음`이 보이고, 다시 정할 수 있다', async () => {
    await renderAt(planningPath('prd'));
    await expect.element(pill(CREATOR.name)).toBeVisible();
    planningOwners.set('prd', null);
    events.changed(SseEntity.enum.membership, CREATOR.userId);
    const none = page.getByRole('button', { name: '담당 없음', exact: true });
    await expect.element(none).toBeVisible();

    await none.click();
    await option(TEAMMATE.name).click();
    await expect.element(pill(TEAMMATE.name)).toBeVisible();
  });

  it('다른 사람이 바꾸면 바로 보인다', async () => {
    await renderAt(planningPath('prd'));
    await expect.element(pill(CREATOR.name)).toBeVisible();
    planningOwners.set('prd', { id: TEAMMATE.userId, name: TEAMMATE.name });
    events.changed(SseEntity.enum.project, crypto.randomUUID());
    await expect.element(pill(TEAMMATE.name)).toBeVisible();
  });

  it('바꾸지 못하면 이유가 보이고 원래 담당으로 돌아간다', async () => {
    const release = holdOwnerChanges([REJECTED]);
    await renderAt(planningPath('prd'));
    await changeTo(CREATOR.name, TEAMMATE.name);
    await expect.element(pill(TEAMMATE.name)).toBeVisible();
    release();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(REJECTED.body.detail);
    await expect.element(pill(CREATOR.name)).toBeVisible();

    await changeTo(CREATOR.name, TEAMMATE.name);
    await expect.element(pill(TEAMMATE.name)).toBeVisible();
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
    await expect.poll(() => ownerName('prd')).toBe(TEAMMATE.name);
  });
});

describe('기획 담당 저장이 밀릴 때', () => {
  useViewport(VIEWPORT);

  it('응답이 늦는 사이 다른 문서로 옮겨 그 담당도 바꾸면 저마다 고른 문서에 저장된다', async () => {
    const release = holdOwnerChanges();
    const { router } = await renderAt(planningPath('prd'));
    await changeTo(CREATOR.name, TEAMMATE.name);
    await moveTo(router, 'policy');
    await expect.element(pill(CREATOR.name)).toBeVisible();
    await changeTo(CREATOR.name, TEAMMATE.name);
    await moveTo(router, 'flow');
    await expect.element(pill(CREATOR.name)).toBeVisible();
    release();
    await expect.poll(savedDocuments).toEqual([DOC.prd, DOC.policy]);
    await expect.poll(() => ownerName('policy')).toBe(TEAMMATE.name);
    expect(ownerName('prd')).toBe(TEAMMATE.name);
    expect(planningOwners.get('flow')?.name).toBe(CREATOR.name);
  });

  it('연결이 끊긴 동안 바꾸고 다른 문서로 옮겨도 다시 연결되면 고른 문서에 저장된다', async () => {
    const { router } = await renderAt(planningPath('prd'));
    await pill(CREATOR.name).click();
    await expect.element(option(TEAMMATE.name)).toBeVisible();
    onlineManager.setOnline(false);
    await option(TEAMMATE.name).click();
    const moved = moveTo(router, 'policy');
    onlineManager.setOnline(true);
    await moved;
    await expect.element(pill(CREATOR.name)).toBeVisible();
    await expect.poll(savedDocuments).toEqual([DOC.prd]);
    await expect.poll(() => ownerName('prd')).toBe(TEAMMATE.name);
    expect(ownerName('policy')).toBe(CREATOR.name);
  });

  it('거절되기 전에 다른 문서로 옮겨도 이유가 보인다', async () => {
    const release = holdOwnerChanges([REJECTED]);
    const { router } = await renderAt(planningPath('prd'));
    await changeTo(CREATOR.name, TEAMMATE.name);
    await moveTo(router, 'policy');
    await expect.element(pill(CREATOR.name)).toBeVisible();
    release();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(REJECTED.body.detail);
    expect(ownerName('prd')).toBe(CREATOR.name);
  });
});
