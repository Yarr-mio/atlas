import type { DraftRelation } from '@/editors/erd/exchange/lib/import-draft';
import type { IssueLog } from '@/editors/erd/exchange/lib/issue-log';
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

export const FIELDS = 'fields';
const NAME = 'name';
const MANY_TO_MANY_SKIPPED =
  'N:M 관계는 PK가 하나인 서로 다른 두 모델일 때만 가져옵니다';
const NO_OPPOSITE = '관계의 상대 필드를 찾지 못했습니다';

export const ownsKey = (field: RelationField) =>
  fieldList(field.relation, FIELDS).length > 0;

/** `@relation("이름", …)`의 이름. 이름 없는 관계는 빈 글 */
function relationName({ relation }: RelationField): string {
  const first = argsOf(relation).get('') ?? argsOf(relation).get(NAME);
  return first?.[0]?.kind === TokenKind.Quoted
    ? (textArg(relation, NAME) ?? '')
    : '';
}

/** 한 모델에서 다른 모델로 가는, 이름이 같은 관계 필드들 */
interface FieldGroup {
  /** 외래키를 가진 필드가 있다 */
  ownsKey: boolean;
  lists: number;
}

const groupKey = (model: string, target: string, name: string) =>
  JSON.stringify([model, target, name]);

function groupFields(models: readonly PrismaModel[]) {
  const groups = new Map<string, FieldGroup>();
  for (const field of models.flatMap(({ relations }) => relations)) {
    const key = groupKey(field.model, field.target, relationName(field));
    const group = groups.get(key) ?? { ownsKey: false, lists: 0 };
    group.ownsKey ||= ownsKey(field);
    group.lists += field.list ? 1 : 0;
    groups.set(key, group);
  }
  return groups;
}

/** 상대 목록이 있는지. 자기 자신을 가리키는 관계는 이 필드도 같은 묶음에 들어 있다 */
const hasOtherList = (
  { model, target }: RelationField,
  opposite: FieldGroup | undefined,
) => (opposite?.lists ?? 0) > (model === target ? 1 : 0);

/** PK가 하나인 모델 → 그 필드 */
const solePks = (models: readonly PrismaModel[]) =>
  new Map(
    models.flatMap(({ table }) => {
      const [first, ...rest] = table.columns.filter(({ pk }) => pk);
      return first && rest.length === 0
        ? [[table.key, first.key] as const]
        : [];
    }),
  );

/**
 * 양쪽이 모두 목록인 관계(연결 테이블을 Prisma가 숨긴 N:M)를 두 PK 사이의 선으로.
 * 필드마다 모델을 훑지 않게 상대 필드와 PK를 먼저 묶어 둔다
 */
export class ImplicitRelations {
  private readonly done = new Set<string>();
  private readonly groups: ReadonlyMap<string, FieldGroup>;
  private readonly pks: ReadonlyMap<string, string>;

  constructor(
    models: readonly PrismaModel[],
    private readonly log: IssueLog,
  ) {
    this.groups = groupFields(models);
    this.pks = solePks(models);
  }

  read(field: RelationField): DraftRelation[] {
    const { model, target } = field;
    const name = relationName(field);
    const opposite = this.groups.get(groupKey(target, model, name));
    if (opposite?.ownsKey) {
      return [];
    }
    if (!field.list || !hasOtherList(field, opposite)) {
      this.log.skipped(field.line, NO_OPPOSITE);
      return [];
    }
    const pair = JSON.stringify([[model, target].sort(), name]);
    if (this.done.has(pair)) {
      return [];
    }
    this.done.add(pair);
    const relation = this.between(field);
    if (!relation) {
      this.log.skipped(field.line, MANY_TO_MANY_SKIPPED);
    }
    return relation ? [relation] : [];
  }

  private between({
    line,
    model,
    target,
  }: RelationField): DraftRelation | null {
    const from = this.pks.get(model);
    const to = this.pks.get(target);
    return from === undefined || to === undefined || model === target
      ? null
      : {
          line: line[0]?.line ?? 1,
          from: { table: model, column: from },
          to: { table: target, column: to },
          cardinality: 'many_to_many',
          onDelete: null,
        };
  }
}
