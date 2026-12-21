/** 디스크립션 · 연결 명세(10절) 공개 이름. index.ts 줄 수 상한 때문에 따로 모은다(내부 도우미는 내보내지 않는다) */
export {
  descriptionsOfFrame,
  descriptionsOfNode,
  hasDescriptionsWithin,
  isScreenNode,
  nextPinNumber,
  pinLabel,
  rootFrame,
  type ScreenDescriptionView,
  screenDescriptionsOf,
  selectScreenDescriptions,
} from './screens-descriptions.ts';
export {
  addScreenDescription,
  deleteScreenDescription,
  type ScreenDescriptionText,
  updateScreenDescription,
} from './screens-description-commands.ts';
export {
  connectScreenDescription,
  reconnectScreenDescription,
  setDescriptionRegion,
} from './screens-description-links.ts';
export {
  type AcceptanceView,
  type FeatureSpecView,
  type FeatureUseView,
  featuresOf,
  policiesOf,
  type PolicyUseView,
  reusableFeatures,
  SCREEN_STATE_KIND_LABEL,
  type ScreenSpecView,
  type ScreenStateView,
  screenSpecOf,
  selectScreenSpec,
  statesOf,
} from './screen-spec.ts';
export {
  addAcceptance,
  addFeatureSpec,
  addScreenState,
  deleteAcceptance,
  deleteScreenState,
  linkFeatureSpec,
  type ScreenStateInput,
  unlinkFeatureSpec,
  updateAcceptance,
  updateFeatureSpec,
  updateScreenState,
} from './screen-spec-commands.ts';
export {
  acknowledgePolicyUse,
  addPolicyUse,
  type PolicyUseInput,
  removePolicyUse,
} from './policy-use-commands.ts';
export {
  policyRowChanges,
  type PolicyRowChange,
  policyRowSeen,
  type PolicyRowState,
  policyRowState,
  selectPolicyRows,
} from './policy-snapshot.ts';
export {
  addCommonPolicy,
  COMMON_POLICY_COLUMNS,
  COMMON_POLICY_TABLE_TITLE,
} from './policy-common-commands.ts';
export {
  screenAbsolutePosition,
  screenDescendants,
  type ScreenNodeView,
  selectScreenNodes,
  selectStoryboardFrames,
  topScreenNodes,
} from './screens-tree.ts';
