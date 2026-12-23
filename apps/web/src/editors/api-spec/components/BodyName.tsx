import type { BodyValue } from '@/editors/api-spec/components/BodyPicker';
import { ItemLink } from '@/editors/api-spec/components/ItemLink';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';

const LIST_SUFFIX = '[]';

/** 본문으로 고른 공용 스키마의 이름 링크. 배열이면 `[]`를 붙인다 */
export function BodyName({ schema, list }: BodyValue) {
  const { spec } = useApiSpec();
  const shared = spec.schemas.find(({ id }) => id === schema);
  const suffix = list ? LIST_SUFFIX : '';
  return shared ? (
    <ItemLink id={shared.id}>{`${shared.name}${suffix}`}</ItemLink>
  ) : null;
}
