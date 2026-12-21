import { z } from 'zod';

/** 브랜치 폴더 안 개발 문서 카테고리(D-2). 사람용 템플릿이 카테고리마다 하나다(D-4) */
export const DevDocTemplateCategory = z.enum([
  'design',
  'plan',
  'work_log',
  'troubleshooting',
  'adr',
]);
export type DevDocTemplateCategory = z.infer<typeof DevDocTemplateCategory>;

export const TemplateSectionNeed = z.enum([
  'required',
  'recommended',
  'optional',
]);
export type TemplateSectionNeed = z.infer<typeof TemplateSectionNeed>;

/** 사람용 템플릿의 H2 절 하나: 제목 · 필요도 · 가이드 */
export interface TemplateSection {
  readonly title: string;
  readonly need: TemplateSectionNeed;
  readonly guide: string;
}

/** 카테고리별 사람용 템플릿(D-4): 필수 H2 + 절 가이드 + 에이전트에게 줄 지시 */
export interface DevDocTemplate {
  readonly sections: readonly TemplateSection[];
  readonly agentInstructions: string;
}

const { required, recommended, optional } = TemplateSectionNeed.enum;

const RELATED = '관련 문서';
const LINK_FLOW =
  '앞 단계 문서(분석 → 계획 → 작업 정리)를 "관련 문서"에 [[파일명]]으로 링크한다.';
const FILL_REQUIRED =
  '필수 절은 빠뜨리지 않는다. 절 안 내용과 절 추가는 자유다. 문서 맨 위에 frontmatter를 넣지 않는다.';

export const DEV_DOC_TEMPLATES: Readonly<
  Record<DevDocTemplateCategory, DevDocTemplate>
> = {
  design: {
    sections: [
      {
        title: '의도',
        need: required,
        guide: '이 일을 왜 하고 싶은지, 무엇을 얻으려는지',
      },
      {
        title: '배경',
        need: required,
        guide: '이 일이 필요해진 상황, 계기, 제약',
      },
      {
        title: '현재 상태',
        need: recommended,
        guide: '관련 코드 · 문서 · 동작의 지금 모습',
      },
      { title: '범위', need: recommended, guide: '다루는 것 / 다루지 않는 것' },
      { title: RELATED, need: recommended, guide: '[[링크]]' },
    ],
    agentInstructions: `분석 문서다. 의도와 배경(왜 이 일을 하는지)이 분명해야 한다. ${FILL_REQUIRED}`,
  },
  plan: {
    sections: [
      {
        title: '이상적인 결과',
        need: required,
        guide: '끝났을 때 무엇이 어떻게 되어 있어야 하는지',
      },
      { title: '현재 상태', need: required, guide: '지금 어떻게 되어 있는지' },
      { title: '문제', need: required, guide: '이상과 현재 사이의 차이' },
      { title: '원인', need: required, guide: '그 차이가 생기는 이유' },
      { title: '해결 방향과 단계', need: recommended, guide: '' },
      { title: '검증 방법', need: recommended, guide: '' },
      {
        title: RELATED,
        need: recommended,
        guide:
          '분석 문서 [[링크]], 바꿀 API · 테이블 [[API 명세#…]] · [[ERD#…]]',
      },
    ],
    agentInstructions: `계획 문서다. 이상적인 결과, 현재 상태, 둘 사이의 문제와 원인이 분명해야 한다. API · 테이블을 바꾸면 [[API 명세#…]] · [[ERD#…]] anchor를 링크한다. ${LINK_FLOW} ${FILL_REQUIRED}`,
  },
  work_log: {
    sections: [
      { title: '요약', need: recommended, guide: '' },
      { title: '변경 전', need: required, guide: '' },
      { title: '변경 후', need: required, guide: '' },
      { title: '변경 이유', need: required, guide: '' },
      {
        title: '확인할 링크',
        need: optional,
        guide: '배포 URL, 미리보기, 관련 화면',
      },
      { title: '스크린샷', need: optional, guide: '' },
      { title: RELATED, need: recommended, guide: '계획 문서 [[링크]]' },
    ],
    agentInstructions: `작업 정리 문서다. 수정 전/후와 변경 이유가 분명해야 한다. 확인할 링크 · 스크린샷은 있으면 넣는다. ${LINK_FLOW} ${FILL_REQUIRED}`,
  },
  troubleshooting: {
    sections: [
      { title: '증상', need: required, guide: '무엇이 어떻게 잘못 동작했는지' },
      { title: '원인', need: required, guide: '' },
      { title: '해결', need: required, guide: '' },
      { title: '배운 점', need: recommended, guide: '다시 겪지 않으려면' },
      { title: '관련', need: recommended, guide: '[[링크]]' },
    ],
    agentInstructions: `트러블슈팅 문서다. 증상 · 원인 · 해결이 분명해야 한다. ${FILL_REQUIRED}`,
  },
  adr: {
    sections: [
      {
        title: '상태',
        need: recommended,
        guide: 'proposed · accepted · deprecated · superseded',
      },
      { title: '맥락', need: required, guide: '결정이 필요해진 상황' },
      { title: '결정', need: required, guide: '' },
      { title: '결과', need: required, guide: '이 결정으로 생기는 일' },
      { title: '관련', need: recommended, guide: '[[링크]]' },
    ],
    agentInstructions: `아키텍처 결정 기록이다. 맥락 · 결정 · 결과가 분명해야 한다. ${FILL_REQUIRED}`,
  },
};
