/** 화면과 이을 수 있는 PRD 요구사항(FR) 하나 */
export interface StoryboardRequirement {
  /** PRD 문서 안 행 id(연결 대상 항목) */
  readonly id: string;
  readonly code: string;
  readonly title: string;
}

/** 스토리보드가 읽는 PRD: 문서 id와 요구사항 목록(SB-3 · SB-6) */
export interface RequirementSource {
  readonly documentId: string;
  readonly requirements: readonly StoryboardRequirement[];
}

/** 요구사항 칩 · 목록 글자 "FR-01 · 공고 저장" */
export function requirementLabel(requirement: StoryboardRequirement): string {
  return [requirement.code, requirement.title].filter(Boolean).join(' · ');
}
