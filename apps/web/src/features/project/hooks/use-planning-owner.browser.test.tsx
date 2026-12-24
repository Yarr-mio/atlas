import type { PlanningOwner } from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { usePlanningOwner } from '@/features/project/hooks/use-planning-owner';
import { HttpStatus } from '@/shared/api-client';
import { createQueryClient } from '@/shared/query/query-client';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
  stubApi,
} from '@/shared/testing/stub-api';

const PRD = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a01';
const POLICY = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a02';
const [MINSEOK, JIEUN, JUNHO] = [
  { id: '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4b01', name: '민석' },
  { id: '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4b02', name: '지은' },
  { id: '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4b03', name: '준호' },
] as const;
const MEMBERS: readonly PlanningOwner[] = [MINSEOK, JIEUN, JUNHO];
const SAVED: ApiReply = { status: HttpStatus.NoContent };
const FAILED: ApiReply = { status: 500, body: { detail: '저장 실패' } };

interface HeldSave {
  readonly path: string;
  readonly userId: string;
  readonly answer: (reply: ApiReply) => void;
}

let owners: Map<string, PlanningOwner>;
/** 답을 기다리는 담당 저장. 테스트가 하나씩 답한다 */
let saves: HeldSave[];

function holdSave({ path, body }: ApiCall): Promise<ApiReply> {
  const { userId } = body as { userId: string };
  return new Promise((resolve) => {
    saves.push({
      path,
      userId,
      answer: (reply) => {
        const owner = MEMBERS.find(({ id }) => id === userId);
        const saved = [...owners.keys()].find((id) => path.includes(id));
        if (reply === SAVED && owner && saved) {
          owners.set(saved, owner);
        }
        resolve(reply);
      },
    });
  });
}

beforeEach(() => {
  owners = new Map([
    [PRD, MINSEOK],
    [POLICY, MINSEOK],
  ]);
  saves = [];
  stubApi((call) =>
    call.method === HttpMethod.Put
      ? holdSave(call)
      : {
          body: {
            items: [
              { id: PRD, kind: 'prd', owner: owners.get(PRD) },
              { id: POLICY, kind: 'policy', owner: owners.get(POLICY) },
            ],
          },
        },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function openOwner() {
  const client = createQueryClient();
  const hook = await renderHook(
    (props?: { documentId: string }) =>
      usePlanningOwner('polaris', 'ATLAS', props?.documentId ?? PRD),
    {
      initialProps: { documentId: PRD },
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  await expect.poll(() => hook.result.current.owner).toEqual(MINSEOK);
  return hook;
}

/** index번째 저장이 서버에 닿으면 답한다 */
async function answer(index: number, reply: ApiReply): Promise<void> {
  await expect.poll(() => saves.length).toBe(index + 1);
  saves[index]?.answer(reply);
}

describe('usePlanningOwner', () => {
  it('차례를 기다리는 저장도, 그 사이 보는 문서가 바뀌면 고른 문서에 저장한다', async () => {
    const { result, act, rerender } = await openOwner();
    await act(() => result.current.change(JIEUN));
    await act(() => result.current.change(JUNHO));
    await rerender({ documentId: POLICY });

    await answer(0, SAVED);
    await answer(1, SAVED);
    expect(saves.map(({ path }) => path)).toEqual([
      expect.stringContaining(PRD),
      expect.stringContaining(PRD),
    ]);
    await rerender({ documentId: PRD });
    await expect.poll(() => result.current.owner).toEqual(JUNHO);
    expect(owners.get(POLICY)).toEqual(MINSEOK);
  });

  it('잇달아 바꾼 첫 저장만 실패하면 실패를 알리지 않는다', async () => {
    const { result, act } = await openOwner();
    await act(() => result.current.change(JIEUN));
    await act(() => result.current.change(JUNHO));

    await answer(0, FAILED);
    await expect.poll(() => saves.length).toBe(2);
    expect(result.current.failure).toBeNull();
    await answer(1, SAVED);
    await expect.poll(() => owners.get(PRD)).toEqual(JUNHO);
    await expect.poll(() => result.current.owner).toEqual(JUNHO);
    expect(result.current.failure).toBeNull();
  });

  it('다른 문서의 저장이 뒤에 성공해도 앞 문서의 실패는 남는다', async () => {
    const { result, act, rerender } = await openOwner();
    await act(() => result.current.change(JIEUN));
    await rerender({ documentId: POLICY });
    await act(() => result.current.change(JUNHO));

    await answer(0, FAILED);
    await answer(1, SAVED);
    await expect.poll(() => owners.get(POLICY)).toEqual(JUNHO);
    await expect.poll(() => result.current.failure).not.toBeNull();
  });
});
