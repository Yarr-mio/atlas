import {
  EnvironmentCells,
  EnvironmentItemType,
  EnvVarCells,
  SetCellPrefix,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type FixedDocItems,
  fixedDocItems,
  itemsOfType,
  live,
  membersOf,
} from './fixed-doc-items.ts';

export interface EnvironmentRowView extends EnvironmentCells {
  readonly id: string;
  readonly deleted: boolean;
  /** 담당 사용자 id */
  readonly owners: readonly string[];
}

export interface EnvVarView extends EnvVarCells {
  readonly id: string;
  readonly deleted: boolean;
}

export interface EnvironmentView {
  readonly environments: readonly EnvironmentRowView[];
  readonly envVars: readonly EnvVarView[];
}

const NO_EXAMPLE = '';

/**
 * 비밀 변수에는 예시가 없다. 한 사람이 비밀로 바꾸는 동안 다른 사람이 예시를 적으면 문서에 둘 다 남을 수 있어
 * 읽을 때 뺀다. 저장을 거부하면 그 문서의 다른 편집까지 잃는다
 */
const withoutSecretExample = (cells: EnvVarCells): EnvVarCells =>
  cells.secret ? { ...cells, example: NO_EXAMPLE } : cells;

/** 지운 항목까지 담은 환경 · 배포(anchor 투영 · 이력 비교용) */
export function environmentOf(items: FixedDocItems): EnvironmentView {
  const { environment, env_var } = EnvironmentItemType.enum;
  return {
    environments: itemsOfType(items, environment, EnvironmentCells).map(
      ({ id, deleted, cells, raw }) => ({
        id,
        deleted,
        ...cells,
        owners: membersOf(raw, SetCellPrefix.Owner),
      }),
    ),
    envVars: itemsOfType(items, env_var, EnvVarCells).map(
      ({ id, deleted, cells }) => ({
        id,
        deleted,
        ...withoutSecretExample(cells),
      }),
    ),
  };
}

/** 편집 화면이 읽는 환경 · 배포(살아 있는 항목만, 순서대로). 실행 · 배포 절차 글은 markdownTextOf */
export function selectEnvironment(doc: Y.Doc): EnvironmentView {
  const { environments, envVars } = environmentOf(fixedDocItems(doc));
  return { environments: live(environments), envVars: live(envVars) };
}
