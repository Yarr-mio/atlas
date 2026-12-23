import type { QaBugDetail } from '@polaris/schema';
import { useState } from 'react';
import {
  useAssignQaBug,
  useCommentQaBug,
  useFixQaBug,
  useNeedsReproQaBug,
  useReverifyQaBug,
  useStartFixQaBug,
} from '@/features/qa/hooks/use-qa-bug-detail';
import { ApiError, HttpStatus } from '@/shared/api-client';

export function useQaBugActions(input: {
  ws: string;
  projectKey: string;
  projectId: string;
  item: QaBugDetail;
  refetch: () => void;
}) {
  const { ws, projectKey, projectId, item, refetch } = input;
  const [comment, setComment] = useState('');
  const [reproOpen, setReproOpen] = useState(false);
  const [fixOpen, setFixOpen] = useState(false);
  const assign = useAssignQaBug(ws, projectKey, projectId, item.id);
  const needs = useNeedsReproQaBug(ws, projectKey, projectId, item.id);
  const start = useStartFixQaBug(ws, projectKey, projectId, item.id);
  const fix = useFixQaBug(ws, projectKey, projectId, item.id);
  const reverify = useReverifyQaBug(ws, projectKey, projectId, item.id);
  const write = useCommentQaBug(ws, projectKey, projectId, item.id);
  const onError = (error: unknown) => {
    if (error instanceof ApiError && error.status === HttpStatus.Conflict) {
      refetch();
    }
  };
  return {
    comment,
    setComment,
    reproOpen,
    setReproOpen,
    fixOpen,
    setFixOpen,
    pending:
      assign.isPending ||
      needs.isPending ||
      start.isPending ||
      fix.isPending ||
      reverify.isPending ||
      write.isPending,
    needsPending: needs.isPending,
    fixPending: fix.isPending,
    onError,
    assign,
    needs,
    start,
    fix,
    reverify,
    write,
  };
}
