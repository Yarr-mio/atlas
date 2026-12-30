import type { DocumentProposalItem } from '@polaris/schema';
import { useParams } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type ProposalDocRef,
  proposalsApi,
} from '@/features/proposals/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

export function useProposalDocRef(documentId: string): ProposalDocRef {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  return { ws, projectKey, documentId };
}

export function useDocumentProposals(documentId: string) {
  const ref = useProposalDocRef(documentId);
  return useQuery({
    queryKey: wsKeys.proposals(ref.ws, documentId),
    queryFn: () => proposalsApi.list(ref),
    enabled: Boolean(ref.ws && ref.projectKey && documentId),
    retry: false,
  });
}

export function useRevertiblePlanningChanges(documentId: string) {
  const ref = useProposalDocRef(documentId);
  return useQuery({
    queryKey: wsKeys.revertibleChanges(ref.ws, documentId),
    queryFn: () => proposalsApi.listRevertible(ref),
    enabled: Boolean(ref.ws && ref.projectKey && documentId),
    retry: false,
  });
}

/**
 * 목록을 다시 읽는다. 끝나는 Promise를 onSettled에 돌려주면 그때까지 처리 중으로 남아 버튼이 풀리지 않는다.
 * 되돌릴 변경의 키도 이 키로 시작해, exact가 없으면 그 조회까지 기다린다
 */
function useRefetchProposals({ ws, documentId }: ProposalDocRef) {
  const client = useQueryClient();
  return () =>
    client.invalidateQueries({
      queryKey: wsKeys.proposals(ws, documentId),
      exact: true,
    });
}

function useAcceptProposal(documentId: string) {
  const ref = useProposalDocRef(documentId);
  const invalidate = useInvalidate();
  const refetchProposals = useRefetchProposals(ref);
  return useMutation({
    mutationFn: ({ id }: DocumentProposalItem) => proposalsApi.accept(ref, id),
    onSuccess: () => {
      invalidate(wsKeys.revertibleChanges(ref.ws, documentId));
    },
    /** 충돌(409)로 실패하면 서버의 제안 상태가 바뀌므로 실패해도 목록을 다시 읽는다 */
    onSettled: refetchProposals,
  });
}

function useRejectProposal(documentId: string) {
  const ref = useProposalDocRef(documentId);
  const refetchProposals = useRefetchProposals(ref);
  return useMutation({
    mutationFn: ({ id }: DocumentProposalItem) => proposalsApi.reject(ref, id),
    onSettled: refetchProposals,
  });
}

/** 제안 수락 · 거절. 새로 시도하면 다른 쪽의 지난 실패는 지우므로 마지막 시도 하나만 남는다 */
export function useProposalDecision(documentId: string) {
  const accept = useAcceptProposal(documentId);
  const reject = useRejectProposal(documentId);
  return {
    accept,
    reject,
    busy: accept.isPending || reject.isPending,
    onAccept: (proposal: DocumentProposalItem) => {
      reject.reset();
      accept.mutate(proposal);
    },
    onReject: (proposal: DocumentProposalItem) => {
      accept.reset();
      reject.mutate(proposal);
    },
  };
}

export type ProposalDecision = ReturnType<typeof useProposalDecision>;

export function useRevertPlanningChange(documentId: string) {
  const ref = useProposalDocRef(documentId);
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (changeId: string) => proposalsApi.revertChange(ref, changeId),
    onSuccess: () => {
      invalidate(wsKeys.revertibleChanges(ref.ws, documentId));
    },
  });
}
