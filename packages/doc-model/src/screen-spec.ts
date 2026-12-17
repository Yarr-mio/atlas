import {
  ACCEPTANCE_FIELDS,
  type AcceptanceFields,
  FEATURE_SPEC_FIELDS,
  type FeatureSpecFields,
  ScreenSpecType,
  ScreenStateKind,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type ScreenDescriptionView,
  screenDescriptionsOf,
} from './screens-descriptions.ts';
import { ScreenKey } from './screens-structure.ts';
import { type ScreenNodeView, selectScreenNodes } from './screens-tree.ts';
import {
  byPos,
  isLive,
  type ItemMap,
  itemsOf,
  ItemKey,
  textAt,
} from './structure.ts';

/** 연결 명세 항목 칸 이름(@polaris/schema screen-spec과 같다). 종류 칸은 ScreenKey.Type */
export const ScreenSpecKey = {
  Owner: 'owner',
  Name: 'name',
  Kind: 'kind',
  Feature: 'feature',
  Target: 'target',
  PolicyDocument: 'policyDocument',
  PolicyRow: 'policyRow',
  Seen: 'seen',
} as const;

/** 화면 상태 종류 이름(SP-2) */
export const SCREEN_STATE_KIND_LABEL: Readonly<
  Record<ScreenStateKind, string>
> = {
  default: '기본',
  loading: '로딩',
  empty: '빈 결과',
  error: '오류',
  done: '완료',
  permission: '권한별',
  other: '기타',
};

export interface ScreenStateView {
  readonly id: string;
  /** 붙은 화면 · 요소 */
  readonly owner: string;
  readonly name: string;
  readonly kind: ScreenStateKind;
}

export interface AcceptanceView extends AcceptanceFields {
  readonly id: string;
  readonly feature: string;
}

export interface FeatureUseView {
  readonly id: string;
  readonly feature: string;
  /** 살아 있는 화면 · 요소 · 디스크립션 */
  readonly target: string;
}

export interface FeatureSpecView extends FeatureSpecFields {
  readonly id: string;
  /** 쓰이는 화면 · 요소 · 디스크립션(잇은 순서) */
  readonly targets: readonly string[];
  /** 인수 기준(만든 순서) */
  readonly criteria: readonly AcceptanceView[];
}

/** 공통 정책 참조(SP-6): 화면 · 요소 · 기능 명세(owner) → 정책 정의표 행 */
export interface PolicyUseView {
  readonly id: string;
  readonly owner: string;
  readonly policyDocument: string;
  readonly policyRow: string;
  /** 마지막으로 확인한 행 내용(SP-9) */
  readonly seen: string;
}

/** 화면 설계 문서 한 장의 연결 명세 */
export interface ScreenSpecView {
  readonly states: readonly ScreenStateView[];
  readonly features: readonly FeatureSpecView[];
  readonly uses: readonly FeatureUseView[];
  readonly policies: readonly PolicyUseView[];
}

/** 연결 명세 항목 종류. 다른 항목이면 undefined */
export function screenSpecTypeOf(item: ItemMap): ScreenSpecType | undefined {
  const type = ScreenSpecType.safeParse(item.get(ScreenKey.Type));
  return type.success ? type.data : undefined;
}

interface Stored {
  readonly id: string;
  readonly pos: string;
  readonly item: ItemMap;
}

function storedByType(doc: Y.Doc): Map<ScreenSpecType, Stored[]> {
  const found = new Map<ScreenSpecType, Stored[]>(
    ScreenSpecType.options.map((type) => [type, []]),
  );
  for (const [id, item] of itemsOf(doc).entries()) {
    const type = screenSpecTypeOf(item);
    if (type && isLive(item)) {
      found.get(type)?.push({ id, pos: textAt(item, ItemKey.Pos), item });
    }
  }
  for (const list of found.values()) {
    list.sort(byPos);
  }
  return found;
}

function textFields<K extends string>(
  item: ItemMap,
  keys: readonly K[],
): Record<K, string> {
  return Object.fromEntries(
    keys.map((key) => [key, textAt(item, key)]),
  ) as Record<K, string>;
}

function stateOf({ id, item }: Stored): ScreenStateView {
  const kind = ScreenStateKind.safeParse(item.get(ScreenSpecKey.Kind));
  return {
    id,
    owner: textAt(item, ScreenSpecKey.Owner),
    name: textAt(item, ScreenSpecKey.Name),
    kind: kind.success ? kind.data : ScreenStateKind.enum.other,
  };
}

/**
 * (기능, 대상) 쌍마다 가장 앞(pos)의 연결 하나만 남긴다. 두 사람이 같은 쌍을 동시에 이으면 연결 항목이 둘 생기므로
 * 읽을 때 하나로 본다(pos 순으로 받는다)
 */
function uniqueUses(uses: readonly FeatureUseView[]): FeatureUseView[] {
  const seen = new Set<string>();
  return uses.filter((use) => {
    const pair = JSON.stringify([use.feature, use.target]);
    if (seen.has(pair)) {
      return false;
    }
    seen.add(pair);
    return true;
  });
}

/** (owner, 정책 행)마다 가장 앞(pos)의 참조 하나만 남긴다(동시에 같은 행을 단 경우) */
function uniquePolicies(policies: readonly PolicyUseView[]): PolicyUseView[] {
  const seen = new Set<string>();
  return policies.filter((policy) => {
    const pair = JSON.stringify([policy.owner, policy.policyRow]);
    if (seen.has(pair)) {
      return false;
    }
    seen.add(pair);
    return true;
  });
}

/**
 * 연결 명세를 읽는다. 지운 화면 · 요소 · 디스크립션에 붙은 상태 · 기능 연결은 뺀다(⌘Z로 대상을 살리면 다시 보인다).
 * 기능 명세 자체는 쓰이는 곳이 없어도 남아 `기존 기능 연결`로 다시 쓸 수 있다
 */
export function screenSpecOf(
  doc: Y.Doc,
  nodes: readonly ScreenNodeView[],
  descriptions: readonly ScreenDescriptionView[],
): ScreenSpecView {
  const liveTargets = new Set([
    ...nodes.map((node) => node.id),
    ...descriptions.map((description) => description.id),
  ]);
  const stored = storedByType(doc);
  const list = (type: ScreenSpecType) => stored.get(type) ?? [];
  const states = list(ScreenSpecType.enum.screen_state)
    .map(stateOf)
    .filter((state) => liveTargets.has(state.owner));
  const featureIds = new Set(
    list(ScreenSpecType.enum.feature_spec).map(({ id }) => id),
  );
  const uses = uniqueUses(
    list(ScreenSpecType.enum.feature_use).map(({ id, item }) => ({
      id,
      feature: textAt(item, ScreenSpecKey.Feature),
      target: textAt(item, ScreenSpecKey.Target),
    })),
  ).filter((use) => featureIds.has(use.feature) && liveTargets.has(use.target));
  const criteria = list(ScreenSpecType.enum.acceptance_criterion).map(
    ({ id, item }) => ({
      id,
      feature: textAt(item, ScreenSpecKey.Feature),
      ...textFields(item, ACCEPTANCE_FIELDS),
    }),
  );
  const features = list(ScreenSpecType.enum.feature_spec).map(
    ({ id, item }) => ({
      id,
      ...textFields(item, FEATURE_SPEC_FIELDS),
      targets: uses
        .filter((use) => use.feature === id)
        .map((use) => use.target),
      criteria: criteria.filter((criterion) => criterion.feature === id),
    }),
  );
  const policyOwners = new Set([...liveTargets, ...featureIds]);
  const policies = uniquePolicies(
    list(ScreenSpecType.enum.policy_use).map(({ id, item }) => ({
      id,
      owner: textAt(item, ScreenSpecKey.Owner),
      policyDocument: textAt(item, ScreenSpecKey.PolicyDocument),
      policyRow: textAt(item, ScreenSpecKey.PolicyRow),
      seen: textAt(item, ScreenSpecKey.Seen),
    })),
  ).filter((policy) => policyOwners.has(policy.owner));
  return { states, features, uses, policies };
}

/** 문서의 연결 명세(useDocSelector용) */
export function selectScreenSpec(doc: Y.Doc): ScreenSpecView {
  const nodes = selectScreenNodes(doc);
  return screenSpecOf(doc, nodes, screenDescriptionsOf(doc, nodes));
}

/** 그 화면 · 요소의 화면 상태(만든 순서) */
export function statesOf(
  spec: ScreenSpecView,
  owner: string,
): ScreenStateView[] {
  return spec.states.filter((state) => state.owner === owner);
}

/** 그 화면 · 요소 · 디스크립션에 이은 기능 명세(잇은 순서) */
export function featuresOf(
  spec: ScreenSpecView,
  target: string,
): FeatureSpecView[] {
  const byId = new Map(spec.features.map((feature) => [feature.id, feature]));
  return spec.uses
    .filter((use) => use.target === target)
    .flatMap((use) => byId.get(use.feature) ?? []);
}

/** `기존 기능 연결`로 고를 수 있는 기능 명세: 그 대상에 아직 잇지 않은 것 */
export function reusableFeatures(
  spec: ScreenSpecView,
  target: string,
): FeatureSpecView[] {
  const linked = new Set(featuresOf(spec, target).map((feature) => feature.id));
  return spec.features.filter((feature) => !linked.has(feature.id));
}

/** 그 화면 · 요소 · 기능 명세가 참조하는 공통 정책(단 순서) */
export function policiesOf(
  spec: ScreenSpecView,
  owner: string,
): PolicyUseView[] {
  return spec.policies.filter((policy) => policy.owner === owner);
}
