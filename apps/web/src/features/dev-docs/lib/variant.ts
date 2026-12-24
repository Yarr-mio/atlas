import { DocumentVariant } from '@polaris/schema';

/** 본문 토글에 보이는 버전(D-9). 기본은 사람용 */
export const BODY_VARIANTS = [
  DocumentVariant.enum.human,
  DocumentVariant.enum.agent,
] as const;
export type BodyVariant = (typeof BODY_VARIANTS)[number];

export const DEFAULT_BODY_VARIANT: BodyVariant = DocumentVariant.enum.human;

export const BODY_VARIANT_LABEL: Readonly<Record<BodyVariant, string>> = {
  human: '사람용',
  agent: 'AI용',
};

/** 이력 탭의 본문 이름. 고정 문서는 항목 말고 설명 글(아키텍처 · 환경)의 절만 이 이름으로 보인다 */
export const DOCUMENT_VARIANT_LABEL: Readonly<Record<DocumentVariant, string>> =
  { ...BODY_VARIANT_LABEL, structured: '설명' };

/** 그 버전이 아직 없을 때 본문 자리에 보이는 말 */
export const MISSING_VARIANT_COPY: Readonly<Record<BodyVariant, string>> = {
  human: '사람용 문서가 아직 없습니다.',
  agent: 'AI용 문서가 아직 없습니다. 에이전트가 쓰면 여기에 보입니다.',
};

/** `[[문서#제목]]`에서 쓴 버전에 제목이 없을 때 찾아볼 다른 버전 */
export function otherVariant(variant: BodyVariant): BodyVariant {
  return variant === DocumentVariant.enum.human
    ? DocumentVariant.enum.agent
    : DocumentVariant.enum.human;
}
