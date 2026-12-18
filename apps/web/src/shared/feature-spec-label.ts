/** 이름 없는 기능 · 상태 · 설명을 보일 글 */
export const UNNAMED_FEATURE = '이름 없는 기능';

/** 기능 명세 칩 · 목록 글자. 이름을 비웠으면 "이름 없는 기능" */
export function featureSpecLabel(feature: { readonly name: string }): string {
  return feature.name || UNNAMED_FEATURE;
}
