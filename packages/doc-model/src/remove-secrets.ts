import {
  ArchitectureItemType,
  EnvironmentItemType,
  FIXED_DOC_NAME_MAX,
  FIXED_DOC_TEXT_MAX,
  looksLikeSecret,
  maskSecrets,
  SECRET_REMOVED_MARK,
  secretRanges,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { markdownTextOf } from './markdown.ts';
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

function cleanCells(item: ItemMap): void {
  const cells = TEXT_CELLS[String(item.get('type'))] ?? {};
  for (const [key, { mark, max }] of Object.entries(cells)) {
    const value = item.get(key);
    if (typeof value !== 'string') {
      continue;
    }
    const masked = maskSecrets(value, mark);
    if (masked !== value) {
      item.set(key, masked.slice(0, max));
    }
  }
}

/** 비밀 변수의 예시와 비밀처럼 보이는 예시는 통째로 비운다 */
function cleanExample(item: ItemMap): void {
  const example = item.get('example');
  if (
    item.get('type') === env_var &&
    typeof example === 'string' &&
    example !== NO_EXAMPLE &&
    (item.get('secret') === true || looksLikeSecret(example))
  ) {
    item.set('example', NO_EXAMPLE);
  }
}

function cleanMarkdown(text: Y.Text): void {
  for (const { index, length } of secretRanges(text.toJSON()).reverse()) {
    text.delete(index, length);
    text.insert(index, SECRET_REMOVED_MARK);
  }
}

/**
 * 아키텍처 개요 · 환경 · 배포에 들어온 비밀 부분만 지운다(지운 항목도). 저장을 거부하면 다른 사람의 편집까지
 * 잃으므로 서버가 저장 직전에 부른다(AC-CM-07). 비밀이 없으면 문서를 바꾸지 않는다.
 * 한 사람이 비밀로 바꾸는 동안 다른 사람이 넣은 예시도 여기서 비워진다. 비밀이 이긴다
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
