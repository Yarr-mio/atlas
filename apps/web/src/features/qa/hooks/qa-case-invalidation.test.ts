import { SseEntity, SseOp } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { qaCaseSeqKey } from '@/features/qa/hooks/use-qa-case';
import { wsKeys } from '@/shared/query/keys';
import { createQueryClient } from '@/shared/query/query-client';
import { INVALIDATION } from '@/shared/realtime/invalidation';

const WS = 'polaris';
const PROJECT_ID = '0192f0a0-0000-7000-8000-000000000002';
const SEQ = 3;

describe('QA 건 상세 쿼리 무효화', () => {
  it('qa_case 이벤트 키로 상세 쿼리를 무효화하면 다시 읽는다', async () => {
    const client = createQueryClient();
    const queryKey = wsKeys.qaCase(WS, PROJECT_ID, qaCaseSeqKey(SEQ));
    let reads = 0;
    await client.fetchQuery({
      queryKey,
      queryFn: () => {
        reads += 1;
        return { seq: SEQ, reads };
      },
    });
    expect(reads).toBe(1);

    const keys = INVALIDATION.qa_case(
      {
        entity: SseEntity.enum.qa_case,
        op: SseOp.enum.updated,
        id: 'case-id',
        workspaceId: '0192f0a0-0000-7000-8000-000000000001',
        projectId: PROJECT_ID,
        at: '2026-12-21T00:00:00.000Z',
      },
      WS,
    );
    expect(keys).toEqual([
      wsKeys.qaCases(WS, PROJECT_ID),
      wsKeys.qaTasks(WS, PROJECT_ID),
    ]);
    for (const key of keys) {
      await client.invalidateQueries({ queryKey: key });
    }
    expect(client.getQueryState(queryKey)?.isInvalidated).toBe(true);

    await client.refetchQueries({ queryKey });
    expect(reads).toBe(2);
  });
});
