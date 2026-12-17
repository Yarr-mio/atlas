import { describe, expect, it } from 'vitest';
import {
  parseRecentDocuments,
  RECENT_DOCUMENT_LIMIT,
  recentInTeam,
  rememberDocument,
} from '@/features/search/lib/recent-documents';

const prd = { ws: 'polaris', projectKey: 'ATLAS', kind: 'prd' } as const;
const flow = { ws: 'polaris', projectKey: 'ATLAS', kind: 'flow' } as const;
const otherTeam = { ws: 'other', projectKey: 'MIO', kind: 'ia' } as const;

describe('최근 연 문서 (IA-5 · IA-6)', () => {
  it('연 문서를 맨 앞에 두고 같은 문서는 하나만 남긴다', () => {
    expect(rememberDocument([prd, flow], flow)).toEqual([flow, prd]);
  });

  it('팀마다 정해진 개수까지만 남기고 다른 팀 기록은 그대로 둔다', () => {
    const kinds = ['prd', 'ia', 'policy', 'flow', 'screens'] as const;
    const full = kinds.map((kind) => ({
      ws: 'polaris',
      projectKey: 'A',
      kind,
    }));
    const next = rememberDocument([...full, otherTeam], prd);
    expect(next.filter((doc) => doc.ws === prd.ws)).toHaveLength(
      RECENT_DOCUMENT_LIMIT,
    );
    expect(next[0]).toEqual(prd);
    expect(next.filter((doc) => doc.ws === otherTeam.ws)).toEqual([otherTeam]);
  });

  it('이 팀에서 지금 있는 프로젝트의 기록만 보인다', () => {
    const gone = { ws: 'polaris', projectKey: 'GONE', kind: 'prd' } as const;
    expect(
      recentInTeam([prd, gone, otherTeam], 'polaris', new Set(['ATLAS'])),
    ).toEqual([prd]);
  });

  it('깨진 저장값 · 모르는 종류는 버린다', () => {
    expect(parseRecentDocuments('{')).toEqual([]);
    expect(parseRecentDocuments(null)).toEqual([]);
    expect(
      parseRecentDocuments(
        JSON.stringify([prd, { ws: 'polaris', projectKey: 'A', kind: 'x' }]),
      ),
    ).toEqual([prd]);
  });
});
