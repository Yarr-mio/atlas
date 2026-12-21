import { describe, expect, it } from 'vitest';
import {
  linkedSpecSearch,
  parsePlanningSearch,
} from '@/features/planning-document/lib/screens-view';

const NODE = '00000000-0000-4000-8000-000000000001';

describe('기획 문서 주소 search (0절 · SP-11)', () => {
  it('보기와 연결 명세를 펼칠 노드를 읽고, 모르는 값 · 빈 값은 뺀다', () => {
    expect(parsePlanningSearch({ view: 'canvas', spec: NODE })).toEqual({
      view: 'canvas',
      spec: NODE,
    });
    expect(parsePlanningSearch({ view: 'storyboard', spec: '' })).toEqual({});
    expect(parsePlanningSearch({ view: 'grid', spec: 3 })).toEqual({});
  });

  it('항목 바로 열기 anchor를 읽고, 빈 값 · 문자열이 아닌 값은 뺀다 (C-6)', () => {
    expect(parsePlanningSearch({ anchor: NODE })).toEqual({ anchor: NODE });
    expect(parsePlanningSearch({ anchor: '' })).toEqual({});
    expect(parsePlanningSearch({ anchor: 7 })).toEqual({});
  });

  it('버전 목록 바로 열기는 true만 읽는다 (C17 → C13)', () => {
    expect(parsePlanningSearch({ versions: true })).toEqual({ versions: true });
    expect(parsePlanningSearch({ versions: 'true' })).toEqual({});
  });

  it('흐름 단계에서 열 주소는 디자인 캔버스 + 그 노드다', () => {
    expect(parsePlanningSearch({ ...linkedSpecSearch(NODE) })).toEqual({
      view: 'canvas',
      spec: NODE,
    });
  });
});
