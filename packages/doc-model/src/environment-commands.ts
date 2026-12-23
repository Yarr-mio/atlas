import {
  EnvironmentCells,
  EnvironmentItemType,
  EnvVarCells,
  hidesSecretExample,
  SetCellPrefix,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type FixedDocEdit,
  fixedItemCommands,
  setFixedMember,
} from './fixed-doc-commands.ts';
import { selectItem } from './selectors.ts';

const NAME_SEPARATOR = '\n';
const NO_EXAMPLE = '';
const SECRET_EXAMPLE: FixedDocEdit = {
  ok: false,
  reason: 'invalid',
  fields: ['example'],
};

const environments = fixedItemCommands({
  type: EnvironmentItemType.enum.environment,
  cells: EnvironmentCells,
  refusesSecrets: true,
  nameOf: ({ name }) => name,
});
/** 레포가 다르면 같은 이름의 변수를 따로 둘 수 있다 */
const envVars = fixedItemCommands({
  type: EnvironmentItemType.enum.env_var,
  cells: EnvVarCells,
  refusesSecrets: true,
  nameOf: ({ name, repoAlias }) => [repoAlias ?? '', name].join(NAME_SEPARATOR),
});

type EnvVarAdd = typeof envVars.add;
type EnvVarUpdate = typeof envVars.update;

export const addEnvironment = environments.add;
export const updateEnvironment = environments.update;

export function setEnvironmentOwner(
  doc: Y.Doc,
  id: string,
  { userId, on }: { userId: string; on: boolean },
  origin?: unknown,
): boolean {
  const member = { prefix: SetCellPrefix.Owner, value: userId, on };
  return setFixedMember(doc, id, member, origin);
}

/** 비밀처럼 보이는 예시, 비밀 변수의 예시는 거부한다(fields에 example) */
export const addEnvVar: EnvVarAdd = (doc, input, options, origin) =>
  hidesSecretExample({
    secret: input.secret ?? false,
    example: input.example ?? NO_EXAMPLE,
  })
    ? envVars.add(doc, input, options, origin)
    : SECRET_EXAMPLE;

/** 비밀로 바꾸면 있던 예시를 함께 지운다 */
export const updateEnvVar: EnvVarUpdate = (doc, id, patch, origin) => {
  const secret = patch.secret ?? selectItem(doc, id)?.fields['secret'] === true;
  if (!secret) {
    return envVars.update(doc, id, patch, origin);
  }
  return (patch.example ?? NO_EXAMPLE) === NO_EXAMPLE
    ? envVars.update(doc, id, { ...patch, example: NO_EXAMPLE }, origin)
    : SECRET_EXAMPLE;
};
