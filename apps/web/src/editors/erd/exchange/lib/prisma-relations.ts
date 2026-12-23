import { ErdOnDelete } from '@polaris/schema';
import type { DraftRelation } from '@/editors/erd/exchange/lib/import-draft';
import type { IssueLog } from '@/editors/erd/exchange/lib/issue-log';
import { toTableName } from '@/editors/erd/exchange/lib/names';
import {
  argsOf,
  fieldList,
  textArg,
} from '@/editors/erd/exchange/lib/prisma-attributes';
import type {
  PrismaModel,
  RelationField,
} from '@/editors/erd/exchange/lib/prisma-model';
import { TokenKind } from '@/editors/erd/exchange/lib/tokens';

const FIELDS = 'fields';
const REFERENCES = 'references';
const ON_DELETE = 'onDelete';
const NAME = 'name';
const MANY_TO_MANY_SKIPPED =
  'N:M 관계는 PK가 하나인 서로 다른 두 모델일 때만 가져옵니다';
const NO_OPPOSITE = '관계의 상대 필드를 찾지 못했습니다';

const ownsKey = (field: RelationField) =>
  fieldList(field.relation, FIELDS).length > 0;

/** `@relation("이름", …)`의 이름. 이름 없는 관계는 빈 글 */
function relationName({ relation }: RelationField): string {
  const first = argsOf(relation).get('') ?? argsOf(relation).get(NAME);
  return first?.[0]?.kind === TokenKind.Quoted
    ? (textArg(relation, NAME) ?? '')
    : '';
}

/** `onDelete: SetNull`. 적지 않았으면 null, 모르는 값이면 undefined */
function onDeleteOf({
  relation,
}: RelationField): ErdOnDelete | null | undefined {
  const rule = argsOf(relation).get(ON_DELETE);
  return rule
    ? ErdOnDelete.safeParse(toTableName(rule[0]?.value ?? '')).data
    : null;
}

const sameFields = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((field) => b.includes(field));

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
  const single = uniqueSets.some((set) => sameFields(set, fields));
  return fields.map((column, index) => ({
    line: field.line[0]?.line ?? 1,
    from: { table: field.target, column: references[index] ?? '' },
    to: { table: field.model, column },
    cardinality: single ? 'one_to_one' : 'one_to_many',
    onDelete,
  }));
}

/** 양쪽이 모두 목록인 관계(연결 테이블을 Prisma가 숨긴 N:M)를 두 PK 사이의 선으로 */
class ImplicitRelations {
  private readonly done = new Set<string>();

  constructor(
    private readonly models: ReadonlyMap<string, PrismaModel>,
    private readonly log: IssueLog,
  ) {}

  read(field: RelationField): DraftRelation[] {
    const opposite = this.oppositesOf(field);
    if (opposite.some(ownsKey)) {
      return [];
    }
    if (!field.list || !opposite.some(({ list }) => list)) {
      this.log.skipped(field.line, NO_OPPOSITE);
      return [];
    }
    const { model, target } = field;
    const pair = JSON.stringify([[model, target].sort(), relationName(field)]);
    if (this.done.has(pair)) {
      return [];
    }
    this.done.add(pair);
    const from = this.keyOf(model);
    const to = this.keyOf(target);
    if (from === null || to === null || model === target) {
      this.log.skipped(field.line, MANY_TO_MANY_SKIPPED);
      return [];
    }
    return [
      {
        line: field.line[0]?.line ?? 1,
        from: { table: model, column: from },
        to: { table: target, column: to },
        cardinality: 'many_to_many',
        onDelete: null,
      },
    ];
  }

  private oppositesOf(field: RelationField): readonly RelationField[] {
    const name = relationName(field);
    return (this.models.get(field.target)?.relations ?? []).filter(
      (each) =>
        each !== field &&
        each.target === field.model &&
        relationName(each) === name,
    );
  }

  private keyOf(model: string): string | null {
    const keys = this.models.get(model)?.table.columns.filter(({ pk }) => pk);
    return keys?.length === 1 ? (keys[0]?.key ?? null) : null;
  }
}

export function prismaRelations(
  models: readonly PrismaModel[],
  log: IssueLog,
): DraftRelation[] {
  const byName = new Map(models.map((model) => [model.table.key, model]));
  const implicit = new ImplicitRelations(byName, log);
  return models.flatMap(({ relations, uniqueSets }) =>
    relations.flatMap((field) =>
      ownsKey(field) ? owned(field, uniqueSets, log) : implicit.read(field),
    ),
  );
}
