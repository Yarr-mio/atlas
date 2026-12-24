import { ErdOnDelete } from '@polaris/schema';
import type { DraftRelation } from '@/editors/erd/exchange/lib/import-draft';
import type { IssueLog } from '@/editors/erd/exchange/lib/issue-log';
import { toTableName } from '@/editors/erd/exchange/lib/names';
import {
  argsOf,
  fieldList,
  fieldSetKey,
} from '@/editors/erd/exchange/lib/prisma-attributes';
import type {
  PrismaModel,
  RelationField,
} from '@/editors/erd/exchange/lib/prisma-model';
import {
  FIELDS,
  ImplicitRelations,
  ownsKey,
} from '@/editors/erd/exchange/lib/prisma-implicit';

const REFERENCES = 'references';
const ON_DELETE = 'onDelete';

/** `onDelete: SetNull`. 적지 않았으면 null, 모르는 값이면 undefined */
function onDeleteOf({
  relation,
}: RelationField): ErdOnDelete | null | undefined {
  const rule = argsOf(relation).get(ON_DELETE);
  return rule
    ? ErdOnDelete.safeParse(toTableName(rule[0]?.value ?? '')).data
    : null;
}

/** 외래키를 가진 쪽의 관계 → 관계선. 여러 필드를 묶은 관계는 짝마다 선 하나다 */
function owned(
  field: RelationField,
  uniqueSets: PrismaModel['uniqueSets'],
  log: IssueLog,
): DraftRelation[] {
  const onDelete = onDeleteOf(field);
  if (onDelete === undefined) {
    log.unread(field.line);
    return [];
  }
  const fields = fieldList(field.relation, FIELDS);
  const references = fieldList(field.relation, REFERENCES);
  const single = uniqueSets.has(fieldSetKey(fields));
  return fields.map((column, index) => ({
    line: field.line[0]?.line ?? 1,
    from: { table: field.target, column: references[index] ?? '' },
    to: { table: field.model, column },
    cardinality: single ? 'one_to_one' : 'one_to_many',
    onDelete,
  }));
}

export function prismaRelations(
  models: readonly PrismaModel[],
  log: IssueLog,
): DraftRelation[] {
  const implicit = new ImplicitRelations(models, log);
  return models.flatMap(({ relations, uniqueSets }) =>
    relations.flatMap((field) => {
      log.tick();
      return ownsKey(field)
        ? owned(field, uniqueSets, log)
        : implicit.read(field);
    }),
  );
}
