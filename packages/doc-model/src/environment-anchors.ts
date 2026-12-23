import {
  EnvironmentCells,
  EnvVarCells,
  FixedDocItemKind,
} from '@polaris/schema';
import { environmentOf } from './environment-view.ts';
import { contractCells, type FixedAnchor } from './fixed-doc-anchor.ts';
import type { FixedDocItems } from './fixed-doc-items.ts';

/** 담당 · 예시는 계약이 아니다 */
const NOT_CONTRACT = ['owners', 'example'];
const REPO_SEPARATOR = '\n';

/** 환경 · 환경 변수. 레포가 다르면 같은 이름의 변수는 겹친 것이 아니다 */
export function environmentAnchors(items: FixedDocItems): FixedAnchor[] {
  const { environments, envVars } = environmentOf(items);
  return [
    ...environments.map(({ id, deleted, ...cells }): FixedAnchor => ({
      itemKey: id,
      kind: FixedDocItemKind.enum.environment,
      name: cells.name,
      deleted,
      cells,
      contract: () => contractCells(EnvironmentCells, cells, NOT_CONTRACT),
    })),
    ...envVars.map(({ id, deleted, ...cells }): FixedAnchor => ({
      itemKey: id,
      kind: FixedDocItemKind.enum.env_var,
      name: cells.name,
      deleted,
      cells,
      contract: () => contractCells(EnvVarCells, cells, NOT_CONTRACT),
      uniqueName: [cells.repoAlias ?? '', cells.name].join(REPO_SEPARATOR),
    })),
  ];
}
