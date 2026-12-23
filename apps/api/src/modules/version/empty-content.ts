import { DOC_SCHEMA_VERSION, type DocumentContent } from '@polaris/schema';

/** 견줄 앞 내용이 없을 때(한 번도 저장 안 됨 · 첫 태그)의 빈 문서 */
export const EMPTY_CONTENT: DocumentContent = {
  meta: { schemaVersion: DOC_SCHEMA_VERSION },
  items: {},
  links: {},
};
