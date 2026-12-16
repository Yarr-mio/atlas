import { describe, expect, it } from 'vitest';
import { DOC_SCHEMA_VERSION } from './document.ts';
import { PLANNING_CONTENT } from './planning-content.ts';
import { ImageRegion } from './screen-spec.ts';
import { ScreenDocumentContent, ScreenNodeType } from './screens.ts';

const FRAME = '00000000-0000-4000-8000-000000000001';
const CHILD = '00000000-0000-4000-8000-000000000002';

type Fields = Record<string, unknown>;

function node(type: string, extra: Fields = {}): Fields {
  return {
    type,
    name: '',
    parent: null,
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    pos: 'a0',
    ...extra,
  };
}

const TYPE_FIELDS: Readonly<Record<ScreenNodeType, Fields>> = {
  frame: { screenId: 'SCR-010', screenPath: '/jobs', start: true },
  group: {},
  rectangle: { fill: '#1F5C4A', cornerRadius: 8 },
  ellipse: {},
  diamond: {},
  line: { points: '0,0 100,40' },
  arrow: { points: '0,40 100,0' },
  freehand: { points: '0,0 10.5,3 20,-1.25' },
  text: { text: '공고 상세', fontSize: 14, textAlign: 'left' },
  image: {
    asset: '00000000-0000-4000-8000-0000000000a1',
    imageCategory: '사진',
  },
};

function content(items: Record<string, Fields>) {
  return {
    meta: { schemaVersion: DOC_SCHEMA_VERSION },
    items,
    links: {},
  };
}

describe('화면 설계 문서 검증 (S-6)', () => {
  it('열 가지 노드 종류를 공통 칸 + 종류별 칸으로 받는다', () => {
    for (const type of ScreenNodeType.options) {
      const doc = content({ [FRAME]: node(type, TYPE_FIELDS[type]) });
      expect(ScreenDocumentContent.safeParse(doc).success, type).toBe(true);
    }
  });

  it('화면 설계 종류의 저장 검증으로 등록돼 있다', () => {
    const doc = content({
      [FRAME]: node('frame'),
      [CHILD]: node('rectangle', { parent: FRAME, pos: 'a1' }),
    });
    expect(PLANNING_CONTENT.screens.safeParse(doc).success).toBe(true);
    expect(
      PLANNING_CONTENT.screens.safeParse(content({ [FRAME]: { title: 'x' } }))
        .success,
    ).toBe(false);
  });

  it('선 종류는 두 점 이상, 크기는 음수가 아니고, 색은 #RRGGBB다', () => {
    const bad: Fields[] = [
      node('line', { points: '0,0' }),
      node('arrow', { points: '0,0 a,b' }),
      node('freehand'),
      node('rectangle', { width: -1 }),
      node('rectangle', { fill: 'red' }),
      node('text'),
      node('frame', { parent: 'not-a-uuid' }),
    ];
    for (const item of bad) {
      expect(
        ScreenDocumentContent.safeParse(content({ [FRAME]: item })).success,
        JSON.stringify(item),
      ).toBe(false);
    }
  });

  it('클릭 동작은 이동 · 뒤로 가기만 저장하고, 이동 대상은 uuid다 (CV-32)', () => {
    const good: Fields[] = [
      node('rectangle', { clickAction: 'navigate', clickTarget: FRAME }),
      node('text', { clickAction: 'back', text: '뒤로' }),
    ];
    for (const item of good) {
      expect(
        ScreenDocumentContent.safeParse(content({ [CHILD]: item })).success,
        JSON.stringify(item),
      ).toBe(true);
    }
    const bad: Fields[] = [
      node('rectangle', { clickAction: 'none' }),
      node('rectangle', { clickAction: 'open' }),
      node('rectangle', { clickAction: 'navigate', clickTarget: 'SCR-010' }),
    ];
    for (const item of bad) {
      expect(
        ScreenDocumentContent.safeParse(content({ [CHILD]: item })).success,
        JSON.stringify(item),
      ).toBe(false);
    }
  });

  it('디스크립션은 붙은 노드(uuid) · 제목 · 내용을 갖는다 (DS-1)', () => {
    const description = (extra: Fields = {}): Fields => ({
      type: 'description',
      target: CHILD,
      title: '저장 선택',
      body: '',
      pos: 'a2',
      ...extra,
    });
    expect(
      ScreenDocumentContent.safeParse(
        content({ [CHILD]: node('rectangle'), [FRAME]: description() }),
      ).success,
    ).toBe(true);
    const bad: Fields[] = [
      description({ target: 'button' }),
      description({ title: undefined }),
      description({ body: 3 }),
    ];
    for (const item of bad) {
      expect(
        ScreenDocumentContent.safeParse(content({ [FRAME]: item })).success,
        JSON.stringify(item),
      ).toBe(false);
    }
  });
  it('연결 명세 항목(화면 상태 · 기능 명세 · 기능 연결 · 인수 기준)을 받는다 (SP-2 · 3 · 7 · 8)', () => {
    const ok = (item: Fields) =>
      ScreenDocumentContent.safeParse(content({ [CHILD]: item })).success;
    const feature: Fields = {
      type: 'feature_spec',
      pos: 'a3',
      name: '공고 저장',
      condition: '로그인',
      trigger: '저장 버튼',
      action: '저장함에 넣는다',
      result: '토스트',
      exception: '비회원은 로그인 창',
      description: '',
      problem: '다시 찾기 어렵다',
      basis: '인터뷰',
      related: 'FR-01',
    };
    expect(
      ok({
        type: 'screen_state',
        pos: 'a3',
        owner: FRAME,
        name: '빈 목록',
        kind: 'empty',
      }),
    ).toBe(true);
    expect(ok(feature)).toBe(true);
    expect(
      ok({ type: 'feature_use', pos: 'a3', feature: FRAME, target: FRAME }),
    ).toBe(true);
    expect(
      ok({
        type: 'acceptance_criterion',
        pos: 'a3',
        feature: FRAME,
        condition: '로그인',
        action: '저장',
        expected: '저장함에 보인다',
      }),
    ).toBe(true);
    expect(
      ok({
        type: 'screen_state',
        pos: 'a3',
        owner: FRAME,
        name: 'x',
        kind: 'busy',
      }),
    ).toBe(false);
    expect(ok({ ...feature, trigger: undefined })).toBe(false);
    expect(
      ok({ type: 'feature_use', pos: 'a3', feature: 'save', target: FRAME }),
    ).toBe(false);
  });

  it('이미지 영역은 0~100% 안이고 이미지 밖으로 나가지 않는다 (SP-5)', () => {
    expect(
      ImageRegion.safeParse({ left: 10, top: 20, width: 50, height: 30 })
        .success,
    ).toBe(true);
    expect(
      ImageRegion.safeParse({ left: 60, top: 0, width: 50, height: 30 })
        .success,
    ).toBe(false);
    expect(
      ImageRegion.safeParse({ left: -1, top: 0, width: 5, height: 5 }).success,
    ).toBe(false);
    const described = {
      type: 'description',
      target: CHILD,
      title: '사진 속 로고',
      body: '',
      pos: 'a2',
      regionLeft: 10,
      regionTop: 10,
      regionWidth: 20,
      regionHeight: 20,
    };
    expect(
      ScreenDocumentContent.safeParse(content({ [FRAME]: described })).success,
    ).toBe(true);
    expect(
      ScreenDocumentContent.safeParse(
        content({ [FRAME]: { ...described, regionWidth: 120 } }),
      ).success,
    ).toBe(false);
  });
});
