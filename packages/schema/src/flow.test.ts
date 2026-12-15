import { describe, expect, it } from 'vitest';
import { DOC_SCHEMA_VERSION } from './document.ts';
import { FlowDocumentContent } from './flow.ts';
import { PLANNING_CONTENT } from './planning-content.ts';

const FLOW = '00000000-0000-4000-8000-000000000001';
const START = '00000000-0000-4000-8000-000000000002';
const END = '00000000-0000-4000-8000-000000000003';
const EDGE = '00000000-0000-4000-8000-000000000004';

function step(id: string, stepType: string, pos: string) {
  return {
    [id]: {
      type: 'flow_step',
      flow: FLOW,
      stepType,
      title: stepType,
      x: 0,
      y: 0,
      width: 120,
      height: 40,
      pos,
    },
  };
}

type Items = Record<string, Record<string, unknown>>;

function content(extra: Items = {}): {
  meta: { schemaVersion: number };
  items: Items;
  links: Record<string, never>;
} {
  return {
    meta: { schemaVersion: DOC_SCHEMA_VERSION },
    items: {
      [FLOW]: { type: 'flow', title: '흐름 1', pos: 'a0' },
      ...step(START, 'start', 'a1'),
      ...step(END, 'end', 'a2'),
      [EDGE]: {
        type: 'flow_edge',
        flow: FLOW,
        from: START,
        to: END,
        title: '',
        route: 'orthogonal',
        pos: 'a3',
      },
      ...extra,
    },
    links: {},
  };
}

describe('FlowDocumentContent', () => {
  it('흐름 · 단계 · 연결선 · 텍스트 · 메모를 받는다', () => {
    const result = FlowDocumentContent.safeParse(
      content({
        '00000000-0000-4000-8000-000000000005': {
          type: 'flow_text',
          flow: FLOW,
          text: '메모 글',
          x: 10,
          y: 10,
          pos: 'a4',
        },
        '00000000-0000-4000-8000-000000000006': {
          type: 'flow_memo',
          flow: FLOW,
          text: '',
          x: 10,
          y: 10,
          width: 160,
          height: 120,
          pos: 'a5',
        },
      }),
    );
    expect(result.success).toBe(true);
    expect(PLANNING_CONTENT.flow).toBe(FlowDocumentContent);
  });

  it('단계 디자인 속성 칸을 검증한다(W05-03이 쓴다)', () => {
    const designed = content();
    Object.assign(designed.items[START]!, {
      font: 'gowun_dodum',
      fontWeight: 700,
      fill: '#FFEEAA',
      strokeStyle: 'dashed',
      opacity: 0.5,
    });
    expect(FlowDocumentContent.safeParse(designed).success).toBe(true);

    Object.assign(designed.items[START]!, { fill: 'red' });
    expect(FlowDocumentContent.safeParse(designed).success).toBe(false);
  });

  it('출발과 도착이 같은 연결선 · 모르는 단계 유형 · 크기 없는 단계는 거절한다', () => {
    const loop = content();
    Object.assign(loop.items[EDGE]!, { to: START });
    expect(FlowDocumentContent.safeParse(loop).success).toBe(false);

    expect(
      FlowDocumentContent.safeParse(
        content(step('00000000-0000-4000-8000-000000000009', 'cloud', 'a9')),
      ).success,
    ).toBe(false);

    const sizeless = content();
    delete sizeless.items[END]!.width;
    expect(FlowDocumentContent.safeParse(sizeless).success).toBe(false);
  });

  it('흐름 항목이 아니면 거절한다', () => {
    expect(
      FlowDocumentContent.safeParse(
        content({
          '00000000-0000-4000-8000-000000000007': { title: '?', pos: 'a7' },
        }),
      ).success,
    ).toBe(false);
  });
});
