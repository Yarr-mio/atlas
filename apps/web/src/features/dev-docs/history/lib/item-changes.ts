import { type ItemChange, ItemChangeKind } from '@polaris/schema';
import type { BadgeTone } from '@/ui';

export const ITEM_CHANGE_LABEL: Readonly<Record<ItemChangeKind, string>> = {
  added: '추가',
  updated: '변경',
  moved: '이동',
  deleted: '삭제',
  restored: '복원',
};

export const ITEM_CHANGE_TONE: Readonly<Record<ItemChangeKind, BadgeTone>> = {
  [ItemChangeKind.enum.added]: 'success',
  [ItemChangeKind.enum.updated]: 'info',
  [ItemChangeKind.enum.moved]: 'info',
  [ItemChangeKind.enum.deleted]: 'danger',
  [ItemChangeKind.enum.restored]: 'success',
};

/** 고정 문서 항목의 칸 이름(CM-6). 키는 doc-model 항목의 칸(FixedAnchor.cells) */
const FIELD_LABEL: Readonly<Record<string, string>> = {
  arrows: '화살표',
  auth: '인증',
  code: '코드',
  color: '색',
  comment: '설명',
  dataType: '타입',
  defaultValue: '기본값',
  deployMethod: '배포 방법',
  description: '설명',
  erdTable: 'ERD 테이블',
  errors: '에러 코드',
  example: '예시',
  fields: '필드',
  handling: '처리',
  httpStatus: 'HTTP 상태',
  kind: '종류',
  message: '메시지',
  method: '메서드',
  name: '이름',
  nullable: 'NULL 허용',
  owners: '담당',
  params: '매개변수',
  path: '경로',
  pk: 'PK',
  relations: '관계',
  repoAlias: '레포',
  requestContentType: '요청 형식',
  requestExample: '요청 예시',
  requestFields: '요청 본문',
  requestList: '요청 배열',
  requestSchema: '요청 스키마',
  required: '필수',
  responseExamples: '응답 예시',
  responses: '응답',
  secret: '비밀',
  status: '상태',
  summary: '요약',
  tags: '태그',
  unique: 'UNIQUE',
  url: '주소',
};

const FIELD_SEPARATOR = ' · ';

/** 바뀐 칸 이름 "경로 · 응답". 이름표가 없는 칸은 키를 그대로 쓴다 */
export function changedFieldNames({ fields }: ItemChange): string {
  return [...new Set(fields.map((field) => FIELD_LABEL[field] ?? field))].join(
    FIELD_SEPARATOR,
  );
}
