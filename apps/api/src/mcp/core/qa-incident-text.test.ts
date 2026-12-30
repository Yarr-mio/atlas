import { randomUUID } from 'node:crypto';
import type { QaIncidentDetail } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { incidentText } from '@/mcp/core/qa-incident-text.ts';

const NOW = '2026-12-30T00:00:00.000Z';
const URL = 'https://status.example.com';

function detail(content: Partial<QaIncidentDetail['content']>) {
  return {
    id: randomUUID(),
    seq: 1,
    key: 'INC-1',
    type: 'report',
    title: '결제 지연',
    createdBy: { userId: randomUUID(), name: '테스터' },
    createdAt: NOW,
    updatedAt: NOW,
    content: { info: {}, links: [], bugs: [], sections: [], ...content },
  } satisfies QaIncidentDetail;
}

describe('장애 리포트 본문 글', () => {
  it('문서 정보는 이름표와 고른 보기, 연결한 버그로 옮긴다', () => {
    const text = incidentText(
      detail({
        info: { system: '결제 서버', grade: 'grade_2' },
        bugs: [{ bugId: randomUUID(), seq: 7, title: '중복 결제' }],
      }),
    );
    expect(text).toContain('- 대상 시스템·서비스: 결제 서버');
    expect(text).toContain('- 장애 등급: 2등급(주요 기능)');
    expect(text).toContain('- 관련 버그 리포트: BUG-7 중복 결제');
    expect(text).toContain('- 처리 상태: (비어 있음)');
  });

  it('절은 번호 순서로, 본문의 칸은 보이는 글로 옮긴다', () => {
    const text = incidentText(
      detail({
        sections: [
          {
            id: randomUUID(),
            key: 'timeline',
            body: [
              {
                type: 'paragraph',
                content: [
                  { type: 'text', text: '상태 페이지 ' },
                  { type: 'qa_field', attrs: { kind: 'url', value: URL } },
                ],
              },
            ],
          },
          { id: randomUUID(), key: 'summary', body: [] },
        ],
      }),
    );
    expect(text).toContain(`## 2. 타임라인 (분 단위)\n상태 페이지 ${URL}`);
    expect(text.indexOf('## 1. ')).toBeLessThan(text.indexOf('## 2. '));
    expect(text).toContain('## 1. 요약 및 영향 범위\n(비어 있음)');
  });
});
