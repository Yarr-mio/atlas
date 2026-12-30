import { z } from 'zod';
import {
  ArchitectureArrowCells,
  ArchitectureNodeCells,
} from './architecture.ts';
import { EnvironmentCells, EnvVarCells } from './environment.ts';
import { ColumnCells, ErdCardinality, ErdOnDelete, TableCells } from './erd.ts';
import {
  FIXED_DOC_NAME_MAX,
  LongText,
  RepoAliasCell,
  ShortText,
} from './fixed-doc-fields.ts';

/** 고정 문서 쓰기 도구가 한 번에 받는 연산 수. 기획 문서 도구와 같다 */
export const FIXED_DOC_OPS_MAX = 50;

/** 요청 하나에서 add_table들이 함께 만드는 컬럼 수의 합. 컬럼마다 이름이 겹치는지 문서 전체를 본다 */
export const ERD_NEW_COLUMNS_MAX = 200;

/** 이미 있는 항목을 가리키는 값: 이름이나 id */
const ItemName = z.string().trim().min(1).max(FIXED_DOC_NAME_MAX);

/**
 * 연산 하나. 저장 칸 스키마의 기본값은 쓰지 않는다. 수정에서 보내지 않은 칸이 기본값으로 덮인다.
 * 모르는 칸은 버리지 않고 거절한다. 환경 변수의 값을 보내면 저장되지 않는다는 것을 알려 준다
 */
const op = <T extends string, S extends z.ZodRawShape>(name: T, shape: S) =>
  z.strictObject({ op: z.literal(name), ...shape });

const columnFields = {
  dataType: ShortText.min(1).optional(),
  pk: z.boolean().optional(),
  nullable: z.boolean().optional(),
  unique: z.boolean().optional(),
  defaultValue: ShortText.nullable().optional(),
  comment: LongText.optional(),
};
const ColumnName = ColumnCells.shape.name;
const TableName = TableCells.shape.name;

const NewColumn = z.strictObject({ name: ColumnName, ...columnFields });
const ColumnTarget = z.strictObject({ table: ItemName, column: ItemName });

const relationEnds = {
  foreignKey: ColumnTarget.describe('외래키 컬럼. 예: orders.user_id'),
  references: ColumnTarget.describe('외래키가 가리키는 컬럼. 예: users.id'),
};
const relationFields = {
  cardinality: ErdCardinality.optional().describe(
    'references → foreignKey 방향. 기본 one_to_many',
  ),
  onDelete: ErdOnDelete.nullable().optional(),
};

export const ErdEditOp = z.discriminatedUnion('op', [
  op('add_table', {
    name: TableName,
    comment: LongText.optional(),
    columns: z.array(NewColumn).max(ERD_NEW_COLUMNS_MAX).optional(),
  }),
  op('update_table', {
    table: ItemName,
    name: TableName.optional(),
    comment: LongText.optional(),
  }),
  op('delete_table', { table: ItemName }),
  op('add_column', { table: ItemName, name: ColumnName, ...columnFields }),
  op('update_column', {
    table: ItemName,
    column: ItemName,
    name: ColumnName.optional(),
    ...columnFields,
  }),
  op('delete_column', { table: ItemName, column: ItemName }),
  op('add_relation', { ...relationEnds, ...relationFields }),
  op('update_relation', { ...relationEnds, ...relationFields }),
  op('delete_relation', relationEnds),
]);
export type ErdEditOp = z.infer<typeof ErdEditOp>;

export function fitsNewColumns(ops: readonly ErdEditOp[]): boolean {
  const count = ops.reduce(
    (sum, edit) => sum + ('columns' in edit ? (edit.columns?.length ?? 0) : 0),
    0,
  );
  return count <= ERD_NEW_COLUMNS_MAX;
}

const SectionTitle = ItemName.regex(
  /^[^\r\n]+$/,
  '제목에는 줄바꿈을 넣을 수 없습니다.',
);

/** 문서에 딸린 Markdown 글(설명 · 실행 절차)의 부분 수정. edit_dev_doc의 연산과 같은 이름이다 */
const textOps = [
  op('append_section', { sectionTitle: SectionTitle, content: z.string() }),
  op('replace_section', { sectionTitle: SectionTitle, content: z.string() }),
  op('delete_section', { sectionTitle: SectionTitle }),
  op('str_replace', { oldStr: z.string().min(1), newStr: z.string() }),
] as const;
export type FixedDocTextOp = z.infer<(typeof textOps)[number]>;

const nodeFields = {
  kind: ArchitectureNodeCells.shape.kind.unwrap().optional(),
  repoAlias: RepoAliasCell.nullable().optional(),
  description: LongText.optional(),
};
const arrowEnds = {
  from: ItemName,
  to: ItemName,
};
const ArrowLabel = ArchitectureArrowCells.shape.label.unwrap();

export const ArchitectureEditOp = z.discriminatedUnion('op', [
  op('add_node', { name: ArchitectureNodeCells.shape.name, ...nodeFields }),
  op('update_node', {
    node: ItemName,
    name: ArchitectureNodeCells.shape.name.optional(),
    ...nodeFields,
  }),
  op('delete_node', { node: ItemName }),
  op('add_arrow', { ...arrowEnds, label: ArrowLabel.optional() }),
  op('update_arrow', {
    ...arrowEnds,
    label: ArrowLabel.optional().describe(
      '지금 라벨. 같은 두 노드 사이에 화살표가 여럿일 때만 필요',
    ),
    newLabel: ArrowLabel,
  }),
  op('delete_arrow', {
    ...arrowEnds,
    label: ArrowLabel.optional().describe(
      '지금 라벨. 같은 두 노드 사이에 화살표가 여럿일 때만 필요',
    ),
  }),
  ...textOps,
]);
export type ArchitectureEditOp = z.infer<typeof ArchitectureEditOp>;

const environmentFields = {
  url: EnvironmentCells.shape.url.unwrap().optional(),
  deployMethod: LongText.optional(),
};
const envVarFields = {
  description: LongText.optional(),
  repoAlias: RepoAliasCell.nullable().optional(),
  required: z.boolean().optional(),
  secret: z
    .boolean()
    .optional()
    .describe('비밀 변수면 true. 예시를 적을 수 없다'),
  example: ShortText.optional().describe('예시. 실제 값을 적지 않는다'),
};

export const EnvironmentEditOp = z.discriminatedUnion('op', [
  op('add_environment', {
    name: EnvironmentCells.shape.name,
    ...environmentFields,
  }),
  op('update_environment', {
    environment: ItemName,
    name: EnvironmentCells.shape.name.optional(),
    ...environmentFields,
  }),
  op('delete_environment', { environment: ItemName }),
  op('add_env_var', { name: EnvVarCells.shape.name, ...envVarFields }),
  op('update_env_var', {
    envVar: ItemName,
    name: EnvVarCells.shape.name.optional(),
    ...envVarFields,
  }),
  op('delete_env_var', { envVar: ItemName }),
  ...textOps,
]);
export type EnvironmentEditOp = z.infer<typeof EnvironmentEditOp>;
