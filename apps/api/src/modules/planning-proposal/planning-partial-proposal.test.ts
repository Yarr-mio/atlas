import { ProposalOpKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { partialProposalTitle } from '@/modules/planning-proposal/planning-partial-proposal.ts';

const opKind = ProposalOpKind.enum.delete;

describe('일부만 제안이 됐을 때의 제목 (#518)', () => {
  it('제안된 변경을 앞에, 요청 제목을 뒤에 적는다', () => {
    const change = { opKind, label: '삭제', targetLabel: '홈' };
    expect(partialProposalTitle('정리', [change])).toBe(
      '삭제 · 홈 (요청: 정리)',
    );
    expect(partialProposalTitle('정리', [change, change])).toBe(
      '삭제 · 홈 외 1건 (요청: 정리)',
    );
    expect(partialProposalTitle('정리', [])).toBe('정리');
  });

  it('대상이 많아 이름이 길면 줄이고 요청 제목은 남긴다', () => {
    const targetLabel = Array.from(
      { length: 100 },
      (_, index) => `도형 ${index}`,
    ).join(', ');
    const title = partialProposalTitle('정리', [
      { opKind, label: '삭제', targetLabel },
    ]);
    expect(title.length).toBeLessThan(200);
    expect(title).toMatch(/^삭제 · 도형 0, .*… \(요청: 정리\)$/);
  });
});
