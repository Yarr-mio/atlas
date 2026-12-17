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

/** 흐름 단계 하나가 이은 항목(화면 설계 화면 · 요소, PRD 요구사항 …)의 id */
export interface StoryboardFlowStep {
  readonly targets: readonly string[];
}

/** 사용자 흐름 하나 = 스토리보드의 기능(SB-3 · SB-6). 단계가 이은 화면과 요구사항을 읽는다 */
export interface StoryboardFlow {
  readonly id: string;
  /** "A · 공고 저장" */
  readonly label: string;
  readonly steps: readonly StoryboardFlowStep[];
}
