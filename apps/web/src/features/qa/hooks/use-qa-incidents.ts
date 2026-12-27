import type { CreateQaIncidentInput } from '@polaris/schema';
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { qaIncidentApi } from '@/features/qa/api/incidents';
import { wsKeys } from '@/shared/query/keys';

export function useQaIncidents(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
) {
  return useQuery({
    queryKey: [...wsKeys.qaIncidents(ws, projectId ?? ''), 'list'] as const,
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaIncidentApi.list(ws, projectKey),
  });
}

export function useQaIncidentBySeq(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  seq: number,
) {
  return useQuery({
    queryKey: [...wsKeys.qaIncidents(ws, projectId ?? ''), seq] as const,
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaIncidentApi.getBySeq(ws, projectKey, seq),
  });
}

export function useCreateQaIncident(
  ws: string,
  projectKey: string,
  projectId: string,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateQaIncidentInput) =>
      qaIncidentApi.create(ws, projectKey, input),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: wsKeys.qaIncidents(ws, projectId),
      }),
  });
}
