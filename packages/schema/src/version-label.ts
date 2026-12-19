import { z } from 'zod';

const VERSION_LABEL_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([a-z]+)\.(0|[1-9]\d*))?$/;
const VERSION_PREFIX = 'v';
const FIRST_LABEL_BASE = '0.0.0';

export const VERSION_LABEL_FORMAT_MESSAGE =
  '1.0.0 또는 1.0.0-beta.1 형식이어야 합니다';

/** 버전 번호(CD-13): `1.0.0` · `1.0.0-beta.1`만 받는다 */
export const VersionLabel = z
  .string()
  .regex(VERSION_LABEL_PATTERN, VERSION_LABEL_FORMAT_MESSAGE);
export type VersionLabel = z.infer<typeof VersionLabel>;

interface ParsedLabel {
  core: readonly [number, number, number];
  pre: { tag: string; number: number } | null;
}

function parseLabel(label: string): ParsedLabel {
  const match = VERSION_LABEL_PATTERN.exec(label);
  if (!match) {
    throw new Error(VERSION_LABEL_FORMAT_MESSAGE);
  }
  const [, major, minor, patch, tag, number] = match;
  return {
    core: [Number(major), Number(minor), Number(patch)],
    pre: tag === undefined ? null : { tag, number: Number(number) },
  };
}

function comparePre(a: ParsedLabel['pre'], b: ParsedLabel['pre']): number {
  if (a === null || b === null) {
    return (a === null ? 1 : 0) - (b === null ? 1 : 0);
  }
  if (a.tag !== b.tag) {
    return a.tag < b.tag ? -1 : 1;
  }
  return a.number - b.number;
}

/** semver 우선순위 비교. 같은 번호의 정식 버전은 사전 버전보다 크다(1.0.0-beta.1 < 1.0.0) */
export function compareVersionLabels(a: string, b: string): number {
  const left = parseLabel(a);
  const right = parseLabel(b);
  for (const [index, part] of left.core.entries()) {
    const diff = part - (right.core[index] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return comparePre(left.pre, right.pre);
}

export function maxVersionLabel(labels: readonly string[]): string | null {
  return labels.reduce<string | null>(
    (max, label) =>
      max === null || compareVersionLabels(label, max) > 0 ? label : max,
    null,
  );
}

export interface NextVersionLabels {
  /** 가장 큰 번호가 사전 버전이면 같은 core의 정식 번호(`1.2.0-beta.1` → `1.2.0`), 아니면 null */
  release: string | null;
  patch: string;
  minor: string;
  major: string;
}

/**
 * 태그 달기 창의 제안 번호(CD-13): 가장 큰 번호의 숫자 부분을 하나씩 올린다. 태그가 없으면 0.0.0에서 올린다.
 * 가장 큰 번호가 사전 버전이면 그 정식 번호도 제안한다
 */
export function nextVersionLabels(max: string | null): NextVersionLabels {
  const { core, pre } = parseLabel(max ?? FIRST_LABEL_BASE);
  const [major, minor, patch] = core;
  return {
    release: pre === null ? null : core.join('.'),
    patch: `${major}.${minor}.${patch + 1}`,
    minor: `${major}.${minor + 1}.0`,
    major: `${major + 1}.0.0`,
  };
}

/** 화면 · 오류 문구의 표기: `v1.0.0` */
export function versionName(label: string): string {
  return `${VERSION_PREFIX}${label}`;
}

/** 번호가 가장 큰 태그보다 작거나 같을 때의 문구(AC-CD-09) */
export function labelNotGreaterMessage(max: string): string {
  return `${versionName(max)}보다 커야 합니다`;
}
