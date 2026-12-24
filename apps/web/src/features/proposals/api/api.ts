import {
  AcceptProposalResult,
  DocumentProposalList,
  RejectProposalResult,
  RevertDocumentChangeResult,
  RevertiblePlanningChangeList,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

export interface ProposalDocRef {
  ws: string;
  projectKey: string;
  documentId: string;
}

const basePath = (ref: ProposalDocRef) =>
  `/workspaces/${encodeURIComponent(ref.ws)}/projects/${encodeURIComponent(ref.projectKey)}/documents/${encodeURIComponent(ref.documentId)}/proposals`;

export const proposalsApi = {
  list: (ref: ProposalDocRef) =>
    apiRequest(basePath(ref), DocumentProposalList),
  accept: (ref: ProposalDocRef, proposalId: string) =>
    apiRequest(
      `${basePath(ref)}/${encodeURIComponent(proposalId)}/accept`,
      AcceptProposalResult,
      { method: 'POST' },
    ),
  reject: (ref: ProposalDocRef, proposalId: string) =>
    apiRequest(
      `${basePath(ref)}/${encodeURIComponent(proposalId)}/reject`,
      RejectProposalResult,
      { method: 'POST' },
    ),
  listRevertible: (ref: ProposalDocRef) =>
    apiRequest(
      `${basePath(ref)}/revertible-changes`,
      RevertiblePlanningChangeList,
    ),
  revertChange: (ref: ProposalDocRef, changeId: string) =>
    apiRequest(
      `${basePath(ref)}/changes/${encodeURIComponent(changeId)}/revert`,
      RevertDocumentChangeResult,
      { method: 'POST' },
    ),
};
