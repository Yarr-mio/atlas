import { REF_LIST_TYPE } from '@polaris/schema';

const LIST_SUFFIX = '[]';
const NULL_SUFFIX = ' | null';

export interface TypeValue {
  readonly dataType: string;
  readonly ref: string | null;
  readonly nullable: boolean;
}

/** 타입 칸에 보이는 글: `string` · `SavedPosting[]` · `datetime | null` */
export function typeLabel(
  { dataType, ref, nullable }: TypeValue,
  schemaNames: ReadonlyMap<string, string>,
): string {
  const name = ref === null ? undefined : schemaNames.get(ref);
  const list = dataType === REF_LIST_TYPE ? LIST_SUFFIX : '';
  const type = name === undefined ? dataType : `${name}${list}`;
  return nullable ? `${type}${NULL_SUFFIX}` : type;
}
