import {
  API_IMPORT_TYPES,
  type ApiImportChange,
  type ApiImportPlan,
} from '@polaris/doc-model';
import { ApiItemType, ItemChangeKind } from '@polaris/schema';

const { deleted } = ItemChangeKind.enum;
const { endpoint, schema, error_code, param, response, field } =
  ApiItemType.enum;

const TYPE_LABEL: Readonly<Record<ApiItemType, string>> = {
  [endpoint]: '엔드포인트',
  [schema]: '공용 스키마',
  [error_code]: '에러 코드',
  [param]: '매개변수',
  [response]: '응답',
  [field]: '필드',
};
const INSIDE = ' › ';

/** 지워지는 것 한 줄: `GET /saves › 404 › reason` · `필드` */
export interface DeleteLine {
  readonly name: string;
  readonly what: string;
  /** 이것을 쓰는 남는 항목의 수 */
  readonly users: number;
}

function removalLines({ name, removals }: ApiImportChange): DeleteLine[] {
  return removals.map(({ type, path }) => ({
    name: [name, ...path].join(INSIDE),
    what: TYPE_LABEL[type],
    users: 0,
  }));
}

/** 가져오기가 지우는 모든 것. 항목째 지우는 것이 앞, 남는 항목 안에서 지우는 것이 뒤 */
export function deleteLines(plan: ApiImportPlan): DeleteLine[] {
  const whole = API_IMPORT_TYPES.flatMap((type) =>
    plan[type]
      .filter(({ kind }) => kind === deleted)
      .map(({ name, users }) => ({ name, what: TYPE_LABEL[type], users })),
  );
  const inside = API_IMPORT_TYPES.flatMap((type) =>
    plan[type].flatMap(removalLines),
  );
  return [...whole, ...inside];
}

/** 추가 · 변경되는 항목(지우는 것은 deleteLines) */
export const keptChanges = (changes: readonly ApiImportChange[]) =>
  changes.filter(({ kind }) => kind !== deleted);
