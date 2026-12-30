import type { PatchQaBugInput } from '@polaris/schema';
import { kindFixed } from '@/modules/qa-case/qa-bug-guard.ts';
import type { QaBugRow } from '@/modules/qa-case/qa-bug-view.ts';

type StoredBody = Pick<
  QaBugRow,
  | 'kind'
  | 'title'
  | 'featureArea'
  | 'severity'
  | 'urgent'
  | 'environment'
  | 'ownerPart'
  | 'deviceInfo'
  | 'repro'
  | 'reproSteps'
  | 'expectedResult'
  | 'actualResult'
  | 'currentUi'
  | 'expectedAfter'
  | 'wantedChange'
  | 'requestReason'
  | 'keepImpact'
>;

const BODY_KEYS = [
  'title',
  'featureArea',
  'severity',
  'urgent',
  'environment',
  'ownerPart',
  'deviceInfo',
  'repro',
  'reproSteps',
  'expectedResult',
  'actualResult',
  'currentUi',
  'expectedAfter',
  'wantedChange',
  'requestReason',
  'keepImpact',
] as const satisfies readonly (keyof StoredBody)[];

/** 보내지 않은 본문 칸을 저장된 값으로 채운 입력 */
export function patchedBody(
  stored: StoredBody,
  patch: PatchQaBugInput,
): PatchQaBugInput & { title: string } {
  if (patch.kind !== stored.kind) {
    throw kindFixed();
  }
  const kept = Object.fromEntries(BODY_KEYS.map((key) => [key, stored[key]]));
  const sent = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  );
  return { ...patch, ...kept, ...sent, title: patch.title ?? stored.title };
}
