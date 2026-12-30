import { describe, expect, it } from 'vitest';
import {
  ArchitectureEditOp,
  EnvironmentEditOp,
  ErdEditOp,
} from './fixed-doc-ops.ts';

describe('고정 문서 쓰기 연산', () => {
  it.each([
    [ErdEditOp, { op: 'update_table', table: 'users' }],
    [ErdEditOp, { op: 'update_column', table: 'users', column: 'id' }],
    [
      ErdEditOp,
      {
        op: 'update_relation',
        foreignKey: { table: 'orders', column: 'user_id' },
        references: { table: 'users', column: 'id' },
      },
    ],
    [ArchitectureEditOp, { op: 'update_node', node: 'api' }],
    [EnvironmentEditOp, { op: 'update_environment', environment: 'prod' }],
    [EnvironmentEditOp, { op: 'update_env_var', envVar: 'PORT' }],
  ])(
    '보내지 않은 칸을 기본값으로 채우지 않는다: $1.op',
    // 채우면 수정이 사람이 적어 둔 다른 칸을 덮는다
    (schema, input) => {
      expect(schema.parse(input)).toEqual(input);
    },
  );

  it.each([
    [ErdEditOp, { op: 'add_table', name: 'users', type: 'x' }],
    [EnvironmentEditOp, { op: 'add_env_var', name: 'PORT', value: '3000' }],
    [EnvironmentEditOp, { op: 'add_env_var', name: 'port' }],
    [ArchitectureEditOp, { op: 'str_replace', oldStr: '', newStr: 'x' }],
  ])('모르는 칸과 쓸 수 없는 값은 거절한다: $1', (schema, input) => {
    expect(schema.safeParse(input).success).toBe(false);
  });
});
