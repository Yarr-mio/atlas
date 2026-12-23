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
import { itemsOf } from './structure.ts';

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
  nameOf: ({ name }) => name,
});
/** 레포가 다르면 같은 이름의 변수를 따로 둘 수 있다 */
const envVars = fixedItemCommands({
  type: EnvironmentItemType.enum.env_var,
  cells: EnvVarCells,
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

/**
 * 비밀 변수에 남은 예시를 비운다(지운 변수도). 한 사람이 비밀로 바꾸는 동안 다른 사람이 예시를 넣으면
 * 두 명령이 모두 성공한 뒤 합쳐져 생긴다. 비밀이 이긴다
 */
export function clearSecretExamples(doc: Y.Doc, origin?: unknown): void {
  const leaked = [...itemsOf(doc).values()].filter(
    (item) =>
      item.get('type') === EnvironmentItemType.enum.env_var &&
      item.get('secret') === true &&
      (item.get('example') ?? NO_EXAMPLE) !== NO_EXAMPLE,
  );
  if (leaked.length > 0) {
    doc.transact(() => {
      for (const item of leaked) {
        item.set('example', NO_EXAMPLE);
      }
    }, origin);
  }
}
