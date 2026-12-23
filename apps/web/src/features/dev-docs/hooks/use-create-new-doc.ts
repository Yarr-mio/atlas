import type { DevDocHead, LinkTarget } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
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

/** 하나씩 잇는다. 하나가 실패해도 나머지는 잇고, 실패한 것과 마지막 이유를 돌려준다 */
async function linkEach(
  ws: string,
  projectKey: string,
  devDocId: string,
  targets: readonly LinkTarget[],
): Promise<UnlinkedDoc | null> {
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
  return items.length === 0 ? null : { devDocId, items, reason };
}

/**
 * 공통 자유 문서 · 폴더 문서를 만들고 고른 기획 항목을 잇는다(D-17). 다 이으면 onDone,
 * 못 이은 것이 있으면 문서는 그대로 두고 unlinked로 알려 다시 시도할 수 있게 한다
 */
export function useCreateNewDoc(
  ws: string,
  projectKey: string,
  onDone: (devDocId: string) => void,
) {
  const createDoc = useCreateDevDoc(ws, projectKey);
  const createCommon = useCreateCommonDoc(ws, projectKey);
  const [unlinked, setUnlinked] = useState<UnlinkedDoc | null>(null);

  const link = async (devDocId: string, targets: readonly LinkTarget[]) => {
    const left = await linkEach(ws, projectKey, devDocId, targets);
    setUnlinked(left);
    if (left === null) {
      onDone(devDocId);
    }
  };
  const create = useMutation({
    mutationFn: async ({ request, links }: CreateInput) => {
      const head: DevDocHead = request.common
        ? await createCommon.mutateAsync(request.input)
        : await createDoc.mutateAsync(request.input);
      await link(head.id, links);
    },
  });
  const retry = useMutation({
    mutationFn: ({ devDocId, items }: UnlinkedDoc) => link(devDocId, items),
  });
  return {
    pending: create.isPending || retry.isPending,
    message: create.error
      ? errorMessage(create.error, CREATE_FAILED)
      : undefined,
    unlinked,
    create: (input: CreateInput) => create.mutate(input),
    retry: () => {
      if (unlinked) {
        retry.mutate(unlinked);
      }
    },
  };
}
