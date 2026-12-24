import { useParams } from '@tanstack/react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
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

export function useAcceptProposal(documentId: string) {
  const ref = useProposalDocRef(documentId);
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (proposalId: string) => proposalsApi.accept(ref, proposalId),
    onSuccess: () => {
      invalidate(wsKeys.proposals(ref.ws, documentId));
      invalidate(wsKeys.revertibleChanges(ref.ws, documentId));
    },
  });
}

export function useRejectProposal(documentId: string) {
  const ref = useProposalDocRef(documentId);
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (proposalId: string) => proposalsApi.reject(ref, proposalId),
    onSuccess: () => {
      invalidate(wsKeys.proposals(ref.ws, documentId));
    },
  });
}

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
