import type { OpenApiNoteKind } from '@polaris/doc-model';

/** 명세에 담지 못했거나 바꿔 담은 것의 안내 */
export const NOTE_LABEL: Readonly<Record<OpenApiNoteKind, string>> = {
  endpoint: '건너뛴 엔드포인트(쓸 수 없는 메서드 · 경로)',
  param: '건너뛴 매개변수(쿠키 · 쓸 수 없는 이름 · 겹친 이름)',
  response: '건너뛴 응답(default · 4XX처럼 번호가 아닌 상태)',
  response_text: '빠진 응답 설명',
  header: '빠진 응답 헤더',
  field: '건너뛴 필드(쓸 수 없는 이름 · 정의가 없는 필수 이름)',
  media_type: '빠진 콘텐츠 타입(여럿 중 하나만 가져옴 · 응답은 JSON으로 봄)',
  constraint: '빠진 제한 · 형식(길이 · 범위 · 고를 값 · 기본값 · null)',
  nested: '타입 이름만 남긴 중첩 객체 · 복합 타입',
  alias: '쓰인 자리에 타입으로 풀어 넣은 스키마',
  renamed: '이름을 바꾼 스키마',
  truncated: '4,000자에서 자른 설명',
  example: '빠진 예시(너무 길거나 여럿)',
  tag: '건너뛴 태그(빈 이름 · 너무 긴 이름)',
  auth: '하나로 줄인 인증(여러 방식 · 권한 범위)',
  unsupported: '읽을 수 없는 값',
  unread: '담는 자리가 없는 칸',
};
