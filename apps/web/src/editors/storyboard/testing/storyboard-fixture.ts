import {
  addFeatureSpec,
  addScreenDescription,
  addScreenNode,
  type AddScreenNodeInput,
  linkItems,
} from '@polaris/doc-model';
import type * as Y from 'yjs';
import type {
  RequirementSource,
  StoryboardRequirement,
} from '@/editors/storyboard/lib/storyboard-types';

export const PRD_DOCUMENT = crypto.randomUUID();
export const FR_SAVE: StoryboardRequirement = {
  id: crypto.randomUUID(),
  code: 'FR-01',
  title: '공고 저장',
};
export const FR_REOPEN: StoryboardRequirement = {
  id: crypto.randomUUID(),
  code: 'FR-02',
  title: '상세 다시 열기',
};
export const REQUIREMENTS: RequirementSource = {
  documentId: PRD_DOCUMENT,
  requirements: [FR_SAVE, FR_REOPEN],
};

const PHONE = { width: 390, height: 844 };
const BUTTON = { x: 40, y: 700, width: 300, height: 48 };
const INNER = { x: 20, y: 100, width: 200, height: 200 };

function add(doc: Y.Doc, input: AddScreenNodeInput): string {
  const id = addScreenNode(doc, input);
  if (id === null) {
    throw new Error('노드를 만들지 못했다');
  }
  return id;
}

function describe(doc: Y.Doc, target: string, title: string, body = '') {
  const id = addScreenDescription(doc, target, { title, body });
  if (id === null) {
    throw new Error('디스크립션을 붙이지 못했다');
  }
  return id;
}

/**
 * 레이어 순서: AL-01 공고 목록(안쪽 프레임 · 상세 보기 버튼) → 프레임 밖 메모 → AL-02 공고 상세(저장 버튼).
 * 공고 목록: 화면 디스크립션 + 버튼 01. 공고 상세: 버튼 01. 공고 상세는 FR-01에 바로, 공고 목록은 버튼을 거쳐 FR-02에 이어졌다
 */
export function seedStoryboard(doc: Y.Doc) {
  const list = add(doc, {
    type: 'frame',
    parent: null,
    rect: { x: 0, y: 0, ...PHONE },
    name: '공고 목록',
    screenId: 'AL-01',
    screenPath: '알림톡 / 공고 홈',
  });
  add(doc, { type: 'frame', parent: list, rect: INNER, name: '안쪽 영역' });
  const listButton = add(doc, {
    type: 'rectangle',
    parent: list,
    rect: BUTTON,
    name: '상세 보기',
  });
  add(doc, {
    type: 'rectangle',
    parent: null,
    rect: { x: 0, y: 1000, width: 200, height: 60 },
    name: '검토 메모',
  });
  const detail = add(doc, {
    type: 'frame',
    parent: null,
    rect: { x: 500, y: 0, ...PHONE },
    name: '공고 상세',
    screenId: 'AL-02',
  });
  const saveButton = add(doc, {
    type: 'rectangle',
    parent: detail,
    rect: BUTTON,
    name: '저장',
  });
  const listNote = describe(doc, list, '공고 홈 첫 화면');
  const openDetail = describe(
    doc,
    listButton,
    '목록에서 상세 열기',
    '공고를 연다',
  );
  const save = describe(doc, saveButton, '저장 선택');
  linkItems(doc, {
    source: detail,
    targetDocument: PRD_DOCUMENT,
    targetItem: FR_SAVE.id,
  });
  linkItems(doc, {
    source: listButton,
    targetDocument: PRD_DOCUMENT,
    targetItem: FR_REOPEN.id,
  });
  return { list, listButton, detail, saveButton, listNote, openDetail, save };
}

function addFeature(doc: Y.Doc, target: string, name: string): string {
  const id = addFeatureSpec(doc, target, { name });
  if (id === null) {
    throw new Error('기능 명세를 만들지 못했다');
  }
  return id;
}

/**
 * 기능 명세 둘: "공고 저장"은 공고 상세의 저장 버튼(요소)에, "상세 열기"는 공고 목록의 상세 보기 버튼(요소)에 달았다.
 * 어느 화면(프레임)에도 바로 달지 않았다
 */
export function seedFeatures(
  doc: Y.Doc,
  { listButton, saveButton }: ReturnType<typeof seedStoryboard>,
) {
  return {
    saveFeature: addFeature(doc, saveButton, '공고 저장'),
    openFeature: addFeature(doc, listButton, '상세 열기'),
  };
}
