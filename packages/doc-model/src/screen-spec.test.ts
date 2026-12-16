import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import {
  featuresOf,
  featureUseOf,
  reusableFeatures,
  selectScreenSpec,
  statesOf,
} from './screen-spec.ts';
import {
  addAcceptance,
  addFeatureSpec,
  addScreenState,
  deleteAcceptance,
  deleteScreenState,
  linkFeatureSpec,
  unlinkFeatureSpec,
  updateAcceptance,
  updateFeatureSpec,
  updateScreenState,
} from './screen-spec-commands.ts';
import { addScreenDescription } from './screens-description-commands.ts';
import {
  connectScreenDescription,
  reconnectScreenDescription,
  setDescriptionRegion,
} from './screens-description-links.ts';
import { selectScreenDescriptions } from './screens-descriptions.ts';
import { deleteScreenNodes } from './screens-commands.ts';
import { add, content, ORIGIN, setup, undoOf } from './screens-test-fixture.ts';

function featureOf(doc: Y.Doc, target: string, name: string): string {
  const id = addFeatureSpec(doc, target, { name }, ORIGIN);
  if (id === null) {
    throw new Error('기능 명세를 만들지 못했다');
  }
  return id;
}

function describeNode(doc: Y.Doc, target: string, title: string): string {
  const id = addScreenDescription(doc, target, { title, body: '' }, ORIGIN);
  if (id === null) {
    throw new Error('디스크립션을 붙이지 못했다');
  }
  return id;
}

const descriptionOf = (doc: Y.Doc, id: string) =>
  selectScreenDescriptions(doc).find((description) => description.id === id);

describe('화면 상태 (SP-2)', () => {
  it('화면 · 요소에 이름 · 종류를 붙이고 고치고 지운다', () => {
    const { doc, frameA, button } = setup();
    const empty = addScreenState(
      doc,
      frameA,
      { name: '검색 결과 없음', kind: 'empty' },
      ORIGIN,
    );
    addScreenState(doc, button, { name: '누름', kind: 'default' }, ORIGIN);
    expect(empty).not.toBeNull();
    expect(
      statesOf(selectScreenSpec(doc), frameA).map((s) => `${s.kind}:${s.name}`),
    ).toEqual(['empty:검색 결과 없음']);

    updateScreenState(
      doc,
      empty!,
      { kind: 'error', name: '불러오기 실패' },
      ORIGIN,
    );
    expect(statesOf(selectScreenSpec(doc), frameA)[0]).toMatchObject({
      kind: 'error',
      name: '불러오기 실패',
    });
    deleteScreenState(doc, empty!, ORIGIN);
    expect(statesOf(selectScreenSpec(doc), frameA)).toEqual([]);
    expect(statesOf(selectScreenSpec(doc), button)).toHaveLength(1);
    expect(content(doc)).toBeTruthy();
  });

  it('없는 노드에는 붙이지 않고, 지운 화면의 상태는 숨겼다가 ⌘Z로 화면을 살리면 다시 보인다', () => {
    const { doc, frameB } = setup();
    expect(
      addScreenState(
        doc,
        crypto.randomUUID(),
        { name: 'x', kind: 'other' },
        ORIGIN,
      ),
    ).toBeNull();
    addScreenState(doc, frameB, { name: '로딩', kind: 'loading' }, ORIGIN);
    const undo = undoOf(doc);
    deleteScreenNodes(doc, [frameB], ORIGIN);
    expect(statesOf(selectScreenSpec(doc), frameB)).toEqual([]);
    undo.undo();
    expect(statesOf(selectScreenSpec(doc), frameB)).toHaveLength(1);
  });
});

describe('기능 명세 (SP-3 · SP-8)', () => {
  it('`기능 추가`는 명세를 만들고 그 화면에 잇는다. 한 번의 ⌘Z로 함께 사라진다', () => {
    const { doc, frameA } = setup();
    const undo = undoOf(doc);
    const save = featureOf(doc, frameA, '공고 저장');
    expect(
      featuresOf(selectScreenSpec(doc), frameA).map((f) => f.name),
    ).toEqual(['공고 저장']);
    expect(content(doc).items[save]).toMatchObject({
      type: 'feature_spec',
      name: '공고 저장',
      trigger: '',
    });
    undo.undo();
    expect(selectScreenSpec(doc).features).toEqual([]);
    expect(selectScreenSpec(doc).uses).toEqual([]);
  });

  it('조건 · 트리거 · 동작 · 결과 · 예외 · 설명 · 기획 의도를 칸마다 고친다', () => {
    const { doc, frameA } = setup();
    const save = featureOf(doc, frameA, '공고 저장');
    updateFeatureSpec(
      doc,
      save,
      {
        condition: '로그인 상태',
        trigger: '저장 버튼',
        action: '저장함에 넣는다',
        result: '저장됨 토스트',
        exception: '비회원은 로그인 창',
        description: '하루 100건까지',
        problem: '다시 찾기 어렵다',
        basis: '인터뷰 5명 중 4명',
        related: 'FR-01',
      },
      ORIGIN,
    );
    expect(featuresOf(selectScreenSpec(doc), frameA)[0]).toMatchObject({
      name: '공고 저장',
      trigger: '저장 버튼',
      problem: '다시 찾기 어렵다',
      related: 'FR-01',
    });
    expect(
      updateFeatureSpec(doc, crypto.randomUUID(), { name: 'x' }, ORIGIN),
    ).toBe(false);
  });

  it('`기존 기능 연결`로 다른 화면 · 요소의 명세를 재사용한다. 같은 대상에 두 번 잇지 않는다', () => {
    const { doc, frameA, frameB, button } = setup();
    const save = featureOf(doc, frameA, '공고 저장');
    expect(reusableFeatures(selectScreenSpec(doc), frameA)).toEqual([]);
    expect(
      reusableFeatures(selectScreenSpec(doc), frameB).map((f) => f.id),
    ).toEqual([save]);

    expect(linkFeatureSpec(doc, save, frameB, ORIGIN)).not.toBeNull();
    expect(linkFeatureSpec(doc, save, button, ORIGIN)).not.toBeNull();
    expect(linkFeatureSpec(doc, save, frameB, ORIGIN)).toBeNull();
    expect(linkFeatureSpec(doc, save, crypto.randomUUID(), ORIGIN)).toBeNull();

    updateFeatureSpec(doc, save, { result: '저장됨' }, ORIGIN);
    const spec = selectScreenSpec(doc);
    expect(spec.features).toHaveLength(1);
    expect(spec.features[0]!.targets).toEqual([frameA, frameB, button]);
    expect(featuresOf(spec, frameB)[0]!.result).toBe('저장됨');
  });

  it('연결 해제는 그 대상에서만 떼고 명세는 남아 다시 이을 수 있다', () => {
    const { doc, frameA, frameB } = setup();
    const save = featureOf(doc, frameA, '공고 저장');
    linkFeatureSpec(doc, save, frameB, ORIGIN);
    const use = featureUseOf(selectScreenSpec(doc), save, frameA)!;
    expect(unlinkFeatureSpec(doc, use.id, ORIGIN)).toBe(true);
    const spec = selectScreenSpec(doc);
    expect(featuresOf(spec, frameA)).toEqual([]);
    expect(reusableFeatures(spec, frameA).map((f) => f.id)).toEqual([save]);
    expect(linkFeatureSpec(doc, save, frameA, ORIGIN)).not.toBeNull();
  });

  it('디스크립션에도 기능을 잇고, 디스크립션을 지우면 그 연결은 숨긴다', () => {
    const { doc, frameA, button } = setup();
    const pin = describeNode(doc, button, '저장 선택');
    const save = featureOf(doc, frameA, '공고 저장');
    expect(linkFeatureSpec(doc, save, pin, ORIGIN)).not.toBeNull();
    expect(selectScreenSpec(doc).features[0]!.targets).toEqual([frameA, pin]);
    deleteScreenNodes(doc, [button], ORIGIN);
    expect(selectScreenSpec(doc).features[0]!.targets).toEqual([frameA]);
  });
});

describe('인수 기준 (SP-7)', () => {
  it('기능 명세마다 조건 · 행동 · 기대 결과를 더하고 고치고 지운다', () => {
    const { doc, frameA } = setup();
    const save = featureOf(doc, frameA, '공고 저장');
    const first = addAcceptance(
      doc,
      save,
      {
        condition: '로그인',
        action: '저장을 누른다',
        expected: '저장함에 보인다',
      },
      ORIGIN,
    );
    addAcceptance(
      doc,
      save,
      { condition: '비회원', action: '저장을 누른다', expected: '로그인 창' },
      ORIGIN,
    );
    expect(
      addAcceptance(
        doc,
        crypto.randomUUID(),
        { condition: '', action: '', expected: '' },
        ORIGIN,
      ),
    ).toBeNull();
    updateAcceptance(
      doc,
      first!,
      { expected: '저장함 맨 위에 보인다' },
      ORIGIN,
    );
    let criteria = selectScreenSpec(doc).features[0]!.criteria;
    expect(criteria.map((c) => c.expected)).toEqual([
      '저장함 맨 위에 보인다',
      '로그인 창',
    ]);
    deleteAcceptance(doc, first!, ORIGIN);
    criteria = selectScreenSpec(doc).features[0]!.criteria;
    expect(criteria.map((c) => c.condition)).toEqual(['비회원']);
    expect(content(doc)).toBeTruthy();
  });
});

describe('요소 ↔ 디스크립션 (SP-4)', () => {
  it('`기존 설명 연결`은 화면 디스크립션을 요소에 잇고, 이미 요소에 이어진 설명은 막는다', () => {
    const { doc, frameA, button, title } = setup();
    const screen = describeNode(doc, frameA, '목록 규칙');
    const pinned = describeNode(doc, button, '저장 선택');
    expect(descriptionOf(doc, screen)!.number).toBeNull();

    expect(connectScreenDescription(doc, screen, title, ORIGIN)).toBe(true);
    expect(descriptionOf(doc, screen)).toMatchObject({
      target: title,
      number: 1,
    });
    expect(connectScreenDescription(doc, pinned, title, ORIGIN)).toBe(false);
    expect(connectScreenDescription(doc, screen, button, ORIGIN)).toBe(false);
    expect(descriptionOf(doc, pinned)!.target).toBe(button);
  });

  it('최상위 프레임에는 잇지 않는다', () => {
    const { doc, frameA, frameB } = setup();
    const screen = describeNode(doc, frameA, '목록 규칙');
    expect(connectScreenDescription(doc, screen, frameB, ORIGIN)).toBe(false);
  });

  it('`설명 다시 연결`은 요소 설명을 다른 요소로 옮기고 ⌘Z로 돌아온다', () => {
    const { doc, frameA, button, title } = setup();
    const pinned = describeNode(doc, button, '저장 선택');
    const screen = describeNode(doc, frameA, '목록 규칙');
    const undo = undoOf(doc);
    expect(reconnectScreenDescription(doc, pinned, title, ORIGIN)).toBe(true);
    expect(descriptionOf(doc, pinned)!.target).toBe(title);
    expect(reconnectScreenDescription(doc, pinned, title, ORIGIN)).toBe(false);
    expect(reconnectScreenDescription(doc, screen, title, ORIGIN)).toBe(false);
    expect(reconnectScreenDescription(doc, pinned, frameA, ORIGIN)).toBe(false);
    undo.undo();
    expect(descriptionOf(doc, pinned)!.target).toBe(button);
  });
});

describe('이미지 영역 (SP-5)', () => {
  it('이미지 설명에 왼쪽 · 위 · 너비 · 높이 %를 적고 지운다. 다른 요소로 옮기면 영역도 지운다', () => {
    const { doc, frameA, button } = setup();
    const photo = add(doc, 'image', frameA, { name: '공고 사진' });
    const logo = describeNode(doc, photo, '회사 로고');
    const region = { left: 10, top: 20, width: 30, height: 15 };
    expect(setDescriptionRegion(doc, logo, region, ORIGIN)).toBe(true);
    expect(descriptionOf(doc, logo)!.region).toEqual(region);
    expect(content(doc).items[logo]).toMatchObject({
      regionLeft: 10,
      regionHeight: 15,
    });

    expect(
      setDescriptionRegion(
        doc,
        logo,
        { left: 80, top: 0, width: 30, height: 10 },
        ORIGIN,
      ),
    ).toBe(false);
    expect(setDescriptionRegion(doc, logo, null, ORIGIN)).toBe(true);
    expect(descriptionOf(doc, logo)!.region).toBeNull();

    setDescriptionRegion(doc, logo, region, ORIGIN);
    reconnectScreenDescription(doc, logo, button, ORIGIN);
    expect(descriptionOf(doc, logo)!.region).toBeNull();
  });

  it('이미지가 아닌 요소의 설명에는 영역을 두지 않는다', () => {
    const { doc, button } = setup();
    const pinned = describeNode(doc, button, '저장 선택');
    expect(
      setDescriptionRegion(
        doc,
        pinned,
        { left: 0, top: 0, width: 10, height: 10 },
        ORIGIN,
      ),
    ).toBe(false);
  });
});
