import type { DevDocHead, LinkTarget } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useCreateCommonDoc } from '@/features/dev-docs/common';
import { useCreateDevDoc } from '@/features/dev-docs/hooks/use-dev-docs';
import type { NewDocRequest } from '@/features/dev-docs/lib/new-doc-form';
import { propertiesApi } from '@/features/dev-docs/properties';
import { errorMessage } from '@/shared/api-client';

const CREATE_FAILED = '문서를 만들지 못했습니다.';
const LINK_FAILED = '연결을 저장하지 못했습니다.';

/** 문서는 만들어졌는데 잇지 못한 항목이 남은 상태 */
export interface UnlinkedDoc {
  devDocId: string;
  items: LinkTarget[];
  reason: string;
}

interface CreateInput {
  request: NewDocRequest;
  /** 만든 뒤 이을 기획 항목. 공통 문서에는 제안이 없다 */
  links: LinkTarget[];
}

interface LinkResult {
  devDocId: string;
  unlinked: UnlinkedDoc | null;
}

interface SendCallbacks {
  onSuccess: (result: LinkResult) => void;
  onError: () => void;
}

/** 하나씩 잇는다. 하나가 실패해도 나머지는 잇고, 실패한 것과 마지막 이유를 돌려준다 */
async function linkEach(
  ws: string,
  projectKey: string,
  devDocId: string,
  targets: readonly LinkTarget[],
): Promise<LinkResult> {
  const items: LinkTarget[] = [];
  let reason = LINK_FAILED;
  for (const target of targets) {
    const { documentId, itemKey } = target;
    try {
      await propertiesApi.linkPlanning(ws, projectKey, devDocId, {
        documentId,
        itemKey,
      });
    } catch (cause) {
      items.push(target);
      reason = errorMessage(cause, LINK_FAILED);
    }
  }
  const unlinked = items.length === 0 ? null : { devDocId, items, reason };
  return { devDocId, unlinked };
}

/**
 * 공통 자유 문서 · 폴더 문서를 만들고 고른 기획 항목을 잇는다(D-17). 다 이으면 onDone,
 * 못 이은 것이 있으면 문서는 그대로 두고 unlinked로 알려 다시 시도할 수 있게 한다.
 * 도중에 창을 닫거나 다른 곳으로 가도 처음 고른 항목은 만든 문서에 끝까지 잇고, onDone은 부르지 않는다
 */
export function useCreateNewDoc(
  ws: string,
  projectKey: string,
  onDone: (devDocId: string) => void,
) {
  const createDoc = useCreateDevDoc(ws, projectKey);
  const createCommon = useCreateCommonDoc(ws, projectKey);
  const [unlinked, setUnlinked] = useState<UnlinkedDoc | null>(null);
  const create = useMutation({
    mutationFn: async ({ request, links }: CreateInput) => {
      const head: DevDocHead = request.common
        ? await createCommon.mutateAsync(request.input)
        : await createDoc.mutateAsync(request.input);
      return linkEach(ws, projectKey, head.id, links);
    },
  });
  const retry = useMutation({
    mutationFn: ({ devDocId, items }: UnlinkedDoc) =>
      linkEach(ws, projectKey, devDocId, items),
  });
  /** 보내는 중. pending은 다음 렌더에서야 바뀌어, 잇달아 온 누름 · Enter를 못 막는다 */
  const sending = useRef(false);
  /** 한 번에 하나만 보낸다. 다 끝나 문서로 가면 풀지 않고, 다시 누를 일이 남았을 때만 푼다 */
  const send = (start: (callbacks: SendCallbacks) => void) => {
    if (sending.current) {
      return;
    }
    sending.current = true;
    // mutate에 넘긴 콜백은 창이 사라진 뒤에는 불리지 않는다
    start({
      onSuccess: (result) => {
        setUnlinked(result.unlinked);
        if (result.unlinked === null) {
          onDone(result.devDocId);
        } else {
          sending.current = false;
        }
      },
      onError: () => {
        sending.current = false;
      },
    });
  };
  return {
    pending: create.isPending || retry.isPending,
    message: create.error
      ? errorMessage(create.error, CREATE_FAILED)
      : undefined,
    unlinked,
    create: (input: CreateInput) =>
      send((callbacks) => create.mutate(input, callbacks)),
    retry: () => {
      if (unlinked) {
        send((callbacks) => retry.mutate(unlinked, callbacks));
      }
    },
  };
}
