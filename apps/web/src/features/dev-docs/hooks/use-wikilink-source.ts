import { DEV_DOC_RESERVED_NAMES, type DevDocHead } from '@polaris/schema';
import { useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import type { WikilinkSource } from '@/editors/markdown';
import { useCreateCommonDoc } from '@/features/dev-docs/common/hooks/use-create-common-doc';
import {
  useCreateDevDoc,
  useDevDocTree,
} from '@/features/dev-docs/hooks/use-dev-docs';
import { devDocLink } from '@/features/dev-docs/lib/links';
import type { BodyVariant } from '@/features/dev-docs/lib/variant';

export interface WikilinkSourceTarget {
  ws: string;
  projectKey: string;
  head: DevDocHead;
  /** 링크를 쓴 버전. `#제목`은 이 버전에서 먼저 찾는다(D-5) */
  variant: BodyVariant;
}

/**
 * 위키링크 대상(D-5 · I02): 같은 프로젝트 개발 문서 파일명(공통 문서 포함) + 고정 문서 이름.
 * 누르면 그 문서를 열고, 없는 이름을 고르면 지금 문서와 같은 폴더 · 카테고리(공통 문서면 공통 자유 문서)에
 * 사람용 새 문서를 만든다(열지 않음)
 */
export function useWikilinkSource({
  ws,
  projectKey,
  head,
  variant,
}: WikilinkSourceTarget): WikilinkSource {
  const { data: tree } = useDevDocTree(ws, projectKey);
  const navigate = useNavigate();
  const { mutateAsync: createDoc } = useCreateDevDoc(ws, projectKey);
  const { mutateAsync: createCommonDoc } = useCreateCommonDoc(ws, projectKey);
  const branchId = head.branch?.id ?? null;
  const { category } = head;
  return useMemo(() => {
    const docs = [
      ...(tree?.common ?? []),
      ...(tree?.branches ?? []).flatMap((branch) => branch.docs),
    ];
    const ids = new Map(docs.map((doc) => [doc.fileName, doc.id] as const));
    const createIn = (title: string) =>
      branchId === null || category === null
        ? createCommonDoc({ title })
        : createDoc({ branchId, category, title });
    return {
      names: [...new Set([...ids.keys(), ...DEV_DOC_RESERVED_NAMES])],
      open: (target, heading) => {
        const id = ids.get(target);
        if (id !== undefined) {
          void navigate({
            ...devDocLink({ ws, projectKey }, id),
            search: heading === null ? {} : { variant, heading },
          });
        }
      },
      create: async (title) => (await createIn(title)).fileName,
    };
  }, [
    tree,
    navigate,
    createDoc,
    createCommonDoc,
    ws,
    projectKey,
    branchId,
    category,
    variant,
  ]);
}
