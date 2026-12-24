import type { PlanningDocument, PlanningOwner } from '@polaris/schema';
import {
  type MutationState,
  type QueryClient,
  useMutation,
  useMutationState,
  useQueryClient,
} from '@tanstack/react-query';
import { projectApi } from '@/features/project/api/api';
import { usePlanningDocuments } from '@/features/project/hooks/use-projects';
import { wsKeys } from '@/shared/query/keys';
import { serialMutation } from '@/shared/query/serial-mutation';

/** 저장이 밀린 사이 다른 문서로 옮겨도 바뀌지 않게 저장마다 문서를 들고 간다 */
interface OwnerChange {
  readonly documentId: string;
  readonly owner: PlanningOwner;
}

export interface PlanningOwnerState {
  /** 담당이 팀에서 빠졌으면 null, 목록을 받기 전이면 undefined */
  readonly owner: PlanningOwner | null | undefined;
  readonly change: (owner: PlanningOwner) => void;
  /** 이 프로젝트에서 가장 최근에 거절된 저장의 원인. 같은 문서를 다시 바꾸거나 닫으면 null */
  readonly failure: Error | null;
  readonly dismiss: () => void;
}

const failedChanges = (mutationKey: readonly unknown[]) =>
  ({ mutationKey, exact: true, status: 'error' }) as const;

function forgetFailures(
  client: QueryClient,
  mutationKey: readonly unknown[],
): void {
  const cache = client.getMutationCache();
  for (const mutation of cache.findAll(failedChanges(mutationKey))) {
    cache.remove(mutation);
  }
}

/** 문서마다 마지막 저장만 보고, 그 가운데 가장 최근에 거절된 것의 원인. 뒤에 다시 고른 저장이 있으면 앞선 실패는 지나간 일이다 */
function latestFailure(
  changes: readonly MutationState<unknown, Error, OwnerChange>[],
): Error | null {
  const last = new Map(
    changes.map(({ variables, error }) => [variables?.documentId, error]),
  );
  const failed = changes.findLast(
    ({ variables, error }) =>
      error !== null && last.get(variables?.documentId) === error,
  );
  return failed?.error ?? null;
}

/**
 * 기획 문서의 담당(CD-2). 바로 반영하고 마지막 저장 뒤 다시 읽으며, 실패하면 다시 읽은 값으로 돌아간다.
 * 거절된 저장은 mutation 캐시에서 읽어, 그 사이 다른 문서로 옮겨 화면이 바뀌어도 이유가 보인다
 */
export function usePlanningOwner(
  ws: string,
  projectKey: string,
  documentId: string,
): PlanningOwnerState {
  const client = useQueryClient();
  const queryKey = wsKeys.planning(ws, projectKey);
  const { data } = usePlanningDocuments(ws, projectKey);
  const serial = serialMutation(client, queryKey);
  const { mutate } = useMutation({
    ...serial.options,
    mutationFn: ({ documentId, owner }: OwnerChange) =>
      projectApi.changePlanningOwner(ws, projectKey, documentId, {
        userId: owner.id,
      }),
    onMutate: async ({ documentId, owner }) => {
      forgetFailures(client, queryKey);
      await client.cancelQueries({ queryKey });
      client.setQueryData<PlanningDocument[]>(queryKey, (documents) =>
        documents?.map((document) =>
          document.id === documentId ? { ...document, owner } : document,
        ),
      );
    },
    onSettled: () => {
      if (serial.isLast()) {
        void client.invalidateQueries({ queryKey });
      }
    },
  });
  const changes = useMutationState<MutationState<unknown, Error, OwnerChange>>({
    filters: { mutationKey: queryKey, exact: true },
  });
  return {
    owner: data?.find(({ id }) => id === documentId)?.owner,
    change: (owner) => mutate({ documentId, owner }),
    failure: latestFailure(changes),
    dismiss: () => forgetFailures(client, queryKey),
  };
}
