import { describe, expect, it } from 'vitest';
import { projectDocument } from './projection.ts';
import { containingScreen } from './screens-projection.ts';
import {
  addScreenNode,
  deleteScreenNodes,
  setScreenNodeRect,
  updateScreenNode,
} from './screens-commands.ts';
import { add, BOX, content, setup } from './screens-test-fixture.ts';
import { addScreenDescription } from './screens-description-commands.ts';
import { setScreenNodeOrder } from './screens-tree-commands.ts';

describe('화면 설계 투영 (저장 노트 "문서 타입별 데이터 위치")', () => {
  it('최상위 프레임(화면 ID가 코드)과 이름 붙인 요소만 anchor다', () => {
    const { doc, frameA, header, button, frameB, memo } = setup();
    updateScreenNode(doc, frameA, { screenId: 'SCR-010' });
    const inner = add(doc, 'frame', frameB, { name: '' });
    const anchors = projectDocument(content(doc), 'screens').anchors;
    expect(anchors.map((a) => a.itemKey).sort()).toEqual(
      [frameA, button, frameB].sort(),
    );
    expect(anchors.map((a) => a.itemKey)).not.toContain(header);
    expect(anchors.map((a) => a.itemKey)).not.toContain(memo);
    expect(anchors.map((a) => a.itemKey)).not.toContain(inner);
    const byKey = new Map(anchors.map((a) => [a.itemKey, a]));
    expect(byKey.get(frameA)).toMatchObject({
      kind: 'screen',
      label: '공고 목록',
      code: 'SCR-010',
      deleted: false,
    });
    expect(byKey.get(frameB)?.code).toBeNull();
    expect(byKey.get(button)).toMatchObject({
      kind: 'screen_element',
      label: '상세 보기 버튼',
      code: null,
    });
  });

  it('디스크립션은 설명 핀 anchor고 이름은 제목(비면 본문)이다', () => {
    const { doc, button } = setup();
    const titled = addScreenDescription(doc, button, {
      title: '저장 선택',
      body: '',
    });
    const untitled = addScreenDescription(doc, button, {
      title: '',
      body: '본문만',
    });
    const anchors = projectDocument(content(doc), 'screens').anchors;
    const byKey = new Map(anchors.map((a) => [a.itemKey, a]));
    expect(byKey.get(titled ?? '')).toMatchObject({
      kind: 'description_pin',
      label: '저장 선택',
      code: null,
      deleted: false,
    });
    expect(byKey.get(untitled ?? '')?.label).toBe('본문만');
  });

  it('위치 · 순서 · 디자인 속성은 내용 해시를 바꾸지 않고, 지우면 deleted다', () => {
    const { doc, frameA, button } = setup();
    const hash = () =>
      projectDocument(content(doc), 'screens').anchors.find(
        (a) => a.itemKey === button,
      )?.content;
    const first = hash();
    setScreenNodeRect(doc, button, { x: 300 });
    setScreenNodeOrder(doc, button, 0);
    updateScreenNode(doc, button, { fill: '#000000' });
    expect(hash()).toBe(first);
    updateScreenNode(doc, button, { name: '저장' });
    expect(hash()).not.toBe(first);
    const inner = add(doc, 'frame', frameA, { name: '' });
    deleteScreenNodes(doc, [frameA]);
    const anchors = projectDocument(content(doc), 'screens').anchors;
    expect(anchors.find((a) => a.itemKey === button)?.deleted).toBe(true);
    expect(anchors.find((a) => a.itemKey === frameA)?.deleted).toBe(true);
    expect(anchors.some((a) => a.itemKey === inner)).toBe(false);
  });

  it('살아 있는 이미지 노드의 파일을 document_asset으로 모은다', () => {
    const { doc, frameA } = setup();
    const asset = crypto.randomUUID();
    const image = addScreenNode(doc, {
      type: 'image',
      parent: frameA,
      rect: BOX,
      asset,
    })!;
    expect(projectDocument(content(doc), 'screens').assets).toEqual([asset]);
    deleteScreenNodes(doc, [image]);
    expect(projectDocument(content(doc), 'screens').assets).toEqual([]);
  });
});

describe('항목이 든 화면 (기획 변경 알림 CD-20)', () => {
  it('화면은 자신, 안쪽 요소와 그 디스크립션은 최상위 프레임이다', () => {
    const { doc, frameA, header, button } = setup();
    const inner = add(doc, 'frame', frameA, { name: '안쪽 틀' });
    const deep = add(doc, 'rectangle', inner);
    const pin = addScreenDescription(doc, button, { title: '설명', body: '' });
    const { items } = content(doc);
    for (const id of [frameA, header, button, inner, deep, pin]) {
      expect(containingScreen(items, id ?? '')).toBe(frameA);
    }
  });

  it('화면과 함께 지운 요소도 그 화면으로 본다', () => {
    const { doc, frameA, button } = setup();
    deleteScreenNodes(doc, [frameA]);
    expect(containingScreen(content(doc).items, button)).toBe(frameA);
  });

  it('프레임 밖 요소와 없는 항목은 화면이 없다', () => {
    const { doc, memo } = setup();
    const { items } = content(doc);
    expect(containingScreen(items, memo)).toBeNull();
    expect(containingScreen(items, 'missing')).toBeNull();
  });
});
