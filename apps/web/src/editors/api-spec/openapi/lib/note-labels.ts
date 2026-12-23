import type { OpenApiNoteKind } from '@polaris/doc-model';

/** 명세에 담지 못했거나 바꿔 담은 것의 안내 */
export const NOTE_LABEL: Readonly<Record<OpenApiNoteKind, string>> = {
  endpoint: '건너뛴 엔드포인트(쓸 수 없는 메서드 · 경로)',
  param: '건너뛴 매개변수(쿠키 · 쓸 수 없는 이름)',
  response: '건너뛴 응답(default · 4XX처럼 번호가 아닌 상태)',
  response_text: '빠진 응답 설명',
  header: '빠진 응답 헤더',
  field: '건너뛴 필드(쓸 수 없는 이름)',
  media_type: '콘텐츠 타입이 여럿이라 하나만 가져옴',
  constraint: '빠진 제한 · 형식(길이 · 범위 · 기본값)',
  nested: '타입 이름만 남긴 중첩 객체 · 복합 타입',
  alias: '쓰인 자리에 타입으로 풀어 넣은 스키마',
  renamed: '이름을 바꾼 스키마',
  truncated: '4,000자에서 자른 설명',
  example: '너무 길어 뺀 예시',
  tag: '건너뛴 태그(빈 이름 · 너무 긴 이름)',
  unsupported: '담는 자리가 없는 것(웹훅 · 콜백 · 서버)',
};
