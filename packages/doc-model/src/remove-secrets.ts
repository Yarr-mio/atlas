import {
  ArchitectureItemType,
  EnvironmentItemType,
  FIXED_DOC_NAME_MAX,
  FIXED_DOC_TEXT_MAX,
  looksLikeSecret,
  maskSecrets,
  SECRET_REMOVED_MARK,
  type SecretRange,
  secretRanges,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { markdownTextOf } from './markdown.ts';
import { indexesWithoutNul, textWithoutNul } from './nul-text.ts';
import { type ItemMap, itemsOf } from './structure.ts';

/** 이름 칸은 위키링크 글자(`[` `]`)를 쓸 수 없다 */
const NAME_MARK = '비밀 값 지움';
const VARIABLE_NAME_MARK = 'SECRET_REMOVED';
/** 주소 칸은 빈칸을 쓸 수 없다 */
const URL_MARK = '***';

interface TextCell {
  readonly mark: string;
  readonly max: number;
}

const LONG: TextCell = { mark: SECRET_REMOVED_MARK, max: FIXED_DOC_TEXT_MAX };
const SHORT: TextCell = { mark: SECRET_REMOVED_MARK, max: FIXED_DOC_NAME_MAX };
const NAME: TextCell = { mark: NAME_MARK, max: FIXED_DOC_NAME_MAX };

const { environment, env_var } = EnvironmentItemType.enum;
const { node, arrow } = ArchitectureItemType.enum;

/** 글을 담는 칸. 지운 뒤에도 그 칸의 모양 검사를 통과하는 말로 바꾼다 */
const TEXT_CELLS: Readonly<Record<string, Readonly<Record<string, TextCell>>>> =
  {
    [environment]: {
      name: NAME,
      url: { mark: URL_MARK, max: FIXED_DOC_NAME_MAX },
      deployMethod: LONG,
    },
    [env_var]: {
      name: { mark: VARIABLE_NAME_MARK, max: FIXED_DOC_NAME_MAX },
      description: LONG,
    },
    [node]: { name: NAME, description: LONG },
    [arrow]: { label: SHORT },
  };

const NO_EXAMPLE = '';

/** 저장할 때 그 이름이 되는 칸들. 칸 이름의 NUL도 저장할 때 빠진다 */
const keysNamed = (item: ItemMap, name: string): string[] =>
  [...item.keys()].filter((key) => textWithoutNul(key) === name);

/** 저장될 칸의 글들(NUL을 뺀 것) */
function textsNamed(item: ItemMap, name: string): [string, string][] {
  return keysNamed(item, name).flatMap((key) => {
    const value = item.get(key);
    return typeof value === 'string' ? [[key, textWithoutNul(value)]] : [];
  });
}

const hasType = (item: ItemMap, type: string): boolean =>
  textsNamed(item, 'type').some(([, value]) => value === type);

function cleanCells(item: ItemMap): void {
  const cells = Object.entries(TEXT_CELLS)
    .filter(([type]) => hasType(item, type))
    .flatMap(([, each]) => Object.entries(each));
  for (const [name, { mark, max }] of cells) {
    for (const [key, value] of textsNamed(item, name)) {
      const masked = maskSecrets(value, mark);
      if (masked !== value) {
        item.set(key, masked.slice(0, max));
      }
    }
  }
}

/** 비밀 변수의 예시와 비밀처럼 보이는 예시는 통째로 비운다 */
function cleanExample(item: ItemMap): void {
  if (!hasType(item, env_var)) {
    return;
  }
  const isSecret = keysNamed(item, 'secret').some(
    (key) => item.get(key) === true,
  );
  for (const [key, example] of textsNamed(item, 'example')) {
    if (example !== NO_EXAMPLE && (isSecret || looksLikeSecret(example))) {
      item.set(key, NO_EXAMPLE);
    }
  }
}

/** 긴 글을 한 번에 나눠 고치는 수. 더 많으면 글을 쪼개는 시간이 제곱으로 늘어 저장이 멈춘다 */
const EDITS_MAX = 1_000;

/** 이웃한 비밀들을 한 번에 바꿀 묶음으로. 비밀이 EDITS_MAX개까지면 하나씩이다 */
function grouped(ranges: readonly SecretRange[]): SecretRange[][] {
  const size = Math.ceil(ranges.length / EDITS_MAX);
  return Array.from({ length: Math.ceil(ranges.length / size) }, (_, order) =>
    ranges.slice(order * size, (order + 1) * size),
  );
}

const endOf = ({ index, length }: SecretRange): number => index + length;

/** 묶음의 첫 비밀부터 마지막 비밀까지를 비밀만 바꿔 이은 글 */
const maskedGroup = (text: string, group: readonly SecretRange[]): string =>
  group
    .map((range, order) => {
      const next = group[order + 1]?.index ?? endOf(range);
      return SECRET_REMOVED_MARK + text.slice(endOf(range), next);
    })
    .join('');

/** 비밀 부분만 바꾼다. 묶은 비밀 사이의 글은 그대로 다시 넣는다 */
function cleanMarkdown(text: Y.Text): void {
  const raw = text.toJSON();
  const plain = textWithoutNul(raw);
  const ranges = secretRanges(plain);
  if (ranges.length === 0) {
    return;
  }
  const at = indexesWithoutNul(raw);
  let from = 0;
  const delta = grouped(ranges).flatMap((group) => {
    const first = group[0]?.index ?? 0;
    const end = Math.max(...group.map(endOf));
    const start = at[first] ?? 0;
    const stop = (at[end - 1] ?? start) + 1;
    const kept = start - from;
    from = stop;
    return [
      ...(kept > 0 ? [{ retain: kept }] : []),
      { insert: maskedGroup(plain, group) },
      { delete: stop - start },
    ];
  });
  text.applyDelta(delta);
}

/**
 * 아키텍처 개요 · 환경 · 배포에 들어온 비밀 부분만 지운다(지운 항목도). 저장을 거부하면 다른 사람의 편집까지
 * 잃으므로 서버가 저장 직전에 부른다(AC-CM-07). 비밀이 없으면 문서를 바꾸지 않는다.
 * 한 사람이 비밀로 바꾸는 동안 다른 사람이 넣은 예시도 여기서 비워진다. 비밀이 이긴다.
 * 저장할 내용에서는 NUL이 빠지므로(toDocumentJson) NUL을 뺀 글과 칸 이름으로 찾는다
 */
export function removeSecrets(doc: Y.Doc, origin?: unknown): void {
  doc.transact(() => {
    for (const item of itemsOf(doc).values()) {
      cleanCells(item);
      cleanExample(item);
    }
    cleanMarkdown(markdownTextOf(doc));
  }, origin);
}
