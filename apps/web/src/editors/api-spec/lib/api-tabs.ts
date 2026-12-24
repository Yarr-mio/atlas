import type { ApiSpecView } from '@polaris/doc-model';
import { ApiItemType } from '@polaris/schema';

const { endpoint, schema, error_code } = ApiItemType.enum;

export const API_TABS = [endpoint, schema, error_code] as const;
export type ApiTab = (typeof API_TABS)[number];

export const TAB_LABEL: Readonly<Record<ApiTab, string>> = {
  endpoint: '엔드포인트',
  schema: '공용 스키마',
  error_code: '에러 코드',
};

const hasId = (items: readonly { id: string }[], id: string) =>
  items.some((item) => item.id === id);

/** 항목이 있는 탭. 지운 항목이면 null */
export function tabOfItem(spec: ApiSpecView, id: string): ApiTab | null {
  if (hasId(spec.endpoints, id)) {
    return endpoint;
  }
  if (hasId(spec.schemas, id)) {
    return schema;
  }
  return hasId(spec.errorCodes, id) ? error_code : null;
}
