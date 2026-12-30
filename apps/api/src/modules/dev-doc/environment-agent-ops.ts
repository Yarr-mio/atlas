import {
  addEnvironment,
  addEnvVar,
  selectEnvironment,
  selectMarkdown,
  updateEnvironment,
  updateEnvVar,
} from '@polaris/doc-model';
import { type EnvironmentEditOp, exampleSecretRanges } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  changeItem,
  createItem,
  type FixedOpRun,
  type FixedOpsResult,
  pickItem,
  rejectEdit,
  removeItem,
  runFixedOps,
  sentCells,
} from '@/modules/dev-doc/fixed-doc-op-run.ts';
import {
  rejectNewSecrets,
  type SecretText,
  secretTextOf,
  writtenTexts,
} from '@/modules/dev-doc/fixed-doc-secret-guard.ts';
import { applyTextOp } from '@/modules/dev-doc/fixed-doc-text-op.ts';

const EnvironmentOp = {
  AddEnvironment: 'add_environment',
  UpdateEnvironment: 'update_environment',
  DeleteEnvironment: 'delete_environment',
  AddEnvVar: 'add_env_var',
  UpdateEnvVar: 'update_env_var',
  DeleteEnvVar: 'delete_env_var',
} as const;

type OpOf<K extends EnvironmentEditOp['op']> = Extract<
  EnvironmentEditOp,
  { op: K }
>;

const ENVIRONMENT = '환경';
const ENV_VAR = '환경 변수';
const SECRET_EXAMPLE = '비밀 변수에는 예시를 적을 수 없습니다.';

/** 비밀 변수에 예시를 보냈는지. secret을 보내지 않은 수정은 지금 값으로 본다 */
function assertNoSecretExample(
  { secret, example }: { secret?: boolean; example?: string },
  current = false,
): void {
  if ((secret ?? current) && example) {
    throw rejectEdit(SECRET_EXAMPLE);
  }
}

function applyEnvironmentOp(
  run: FixedOpRun,
  op: OpOf<'update_environment' | 'delete_environment'>,
): string {
  const { environments } = selectEnvironment(run.doc);
  const { id } = pickItem(environments, ENVIRONMENT, op.environment);
  if (op.op === EnvironmentOp.DeleteEnvironment) {
    return removeItem(run, id);
  }
  const { op: _op, environment: _environment, ...cells } = op;
  return changeItem(run, id, () =>
    updateEnvironment(run.doc, id, sentCells(cells)),
  );
}

function applyEnvVarOp(
  run: FixedOpRun,
  op: OpOf<'update_env_var' | 'delete_env_var'>,
): string {
  const { envVars } = selectEnvironment(run.doc);
  const { id, secret } = pickItem(envVars, ENV_VAR, op.envVar);
  if (op.op === EnvironmentOp.DeleteEnvVar) {
    return removeItem(run, id);
  }
  assertNoSecretExample(op, secret);
  const { op: _op, envVar: _envVar, ...cells } = op;
  return changeItem(run, id, () => updateEnvVar(run.doc, id, sentCells(cells)));
}

function applyOp(run: FixedOpRun, op: EnvironmentEditOp): string | null {
  switch (op.op) {
    case EnvironmentOp.AddEnvironment: {
      const { op: _op, ...cells } = op;
      return createItem(run, addEnvironment(run.doc, cells));
    }
    case EnvironmentOp.UpdateEnvironment:
    case EnvironmentOp.DeleteEnvironment:
      return applyEnvironmentOp(run, op);
    case EnvironmentOp.AddEnvVar: {
      assertNoSecretExample(op);
      const { op: _op, ...sent } = op;
      const cells = { name: op.name, ...sentCells(sent) };
      return createItem(run, addEnvVar(run.doc, cells));
    }
    case EnvironmentOp.UpdateEnvVar:
    case EnvironmentOp.DeleteEnvVar:
      return applyEnvVarOp(run, op);
    default:
      return applyTextOp(run, op);
  }
}

const exampleTextOf = (name: string, example: string): SecretText => ({
  text: example,
  ranges: exampleSecretRanges(name, example),
});

function textsOf(doc: Y.Doc): SecretText[] {
  const { environments, envVars } = selectEnvironment(doc);
  const texts = [
    ...environments.flatMap(({ name, url, deployMethod }) => [
      name,
      url,
      deployMethod,
    ]),
    ...envVars.flatMap(({ name, description }) => [name, description]),
    selectMarkdown(doc),
  ];
  return [
    ...texts.map(secretTextOf),
    ...envVars.map(({ name, example }) => exampleTextOf(name, example)),
  ];
}

/** 연산에 적힌 예시. 이름이 비밀인 변수의 예시는 이름과 함께 봐야 비밀인지 안다 */
function writtenExample(
  op: EnvironmentEditOp,
  nameOf: (ref: string) => string,
): SecretText[] {
  if (op.op === EnvironmentOp.AddEnvVar) {
    return [exampleTextOf(op.name, op.example ?? '')];
  }
  return op.op === EnvironmentOp.UpdateEnvVar
    ? [exampleTextOf(op.name ?? nameOf(op.envVar), op.example ?? '')]
    : [];
}

/** 환경 · 환경 변수 · 실행 배포 절차 글의 연산을 적용하고 역연산을 돌려준다. 담당은 사람이 정한다 */
export function applyEnvironmentOps(
  doc: Y.Doc,
  ops: readonly EnvironmentEditOp[],
): FixedOpsResult {
  const { envVars } = selectEnvironment(doc);
  const nameOf = (ref: string) =>
    envVars.find(({ id }) => id === ref)?.name ?? ref;
  const writtenOf = (op: EnvironmentEditOp) => [
    ...writtenTexts(op),
    ...writtenExample(op, nameOf),
  ];
  return rejectNewSecrets(doc, { ops, textsOf, writtenOf }, () =>
    runFixedOps(doc, ops, applyOp),
  );
}
