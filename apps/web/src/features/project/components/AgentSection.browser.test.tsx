import type { Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { AgentSection } from '@/features/project/components/AgentSection';

const PROJECT: Project = {
  id: '0193a000-0000-7000-8000-000000000001',
  key: 'ATLAS',
  name: 'Atlas',
  agentDirectEdit: false,
  agentPlanningWritePolicy: 'propose_edits',
  createdAt: '2026-12-23T00:00:00.000Z',
};

describe('F08 AgentSection 4단 세그먼트', () => {
  it('4개 선택지를 표시하고 클릭 시 agentPlanningWritePolicy로 PATCH한다', async () => {
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            ...PROJECT,
            agentPlanningWritePolicy: 'propose_creates',
            agentDirectEdit: true,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const onSaved = vi.fn();
    const onConnectAi = vi.fn();

    const screen = await render(
      <AgentSection
        ws="polaris"
        project={PROJECT}
        onSaved={onSaved}
        onConnectAi={onConnectAi}
      />,
    );

    await expect
      .element(screen.getByRole('radio', { name: '수정만 제안' }))
      .toHaveAttribute('aria-checked', 'true');
    await expect
      .element(screen.getByRole('radio', { name: '모두 제안' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('radio', { name: '생성만 제안' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('radio', { name: '모두 바로 반영' }))
      .toBeVisible();
    await expect
      .element(
        screen.getByText(
          '바로 반영된 변경은 문서 이력에서 되돌릴 수 있습니다.',
        ),
      )
      .toBeVisible();

    await screen.getByRole('radio', { name: '생성만 제안' }).click();
    await expect.poll(() => onSaved).toHaveBeenCalledOnce();
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(init?.method).toBe('PATCH');
    const body = typeof init?.body === 'string' ? init.body : '{}';
    expect(JSON.parse(body)).toEqual({
      agentPlanningWritePolicy: 'propose_creates',
    });
    await screen.getByRole('button', { name: '내 AI 도구 연결하기' }).click();
    expect(onConnectAi).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});
