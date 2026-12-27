import {
  type PrdImage,
  QA_INCIDENT_SECTIONS,
  type QaIncidentDetail,
  type QaIncidentNode,
  QaIncidentType,
} from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { exportIncident } from '@/features/qa/lib/incident-export';
import { IncidentExportFormat } from '@/features/qa/lib/incident-labels';
import { zipEntries, zipEntryText } from '@/features/qa/lib/qa-tc-xlsx-archive';
import { FILE_EXPORT_TEST_MS } from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const AT = '2026-12-25T00:00:00.000Z';
const PERSON = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
};
/** 넣은 자리마다 다른 파일 */
const ASSET = {
  body: '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a51',
  list: '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a52',
  quote: '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a53',
  cell: '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a54',
} as const;
const IMAGE_COUNT = Object.keys(ASSET).length;
const WIDE = { width: 1200, height: 300 };
/** 본문 폭 600px에서 목록 들여쓰기 48px, 세 칸 표의 한 칸은 여백 15px 제외 */
const WORD_WIDTHS = [600, 552, 600, 185];
const EMU_PER_PX = 9525;

const text = (value: string): QaIncidentNode => ({
  type: 'paragraph',
  content: [{ type: 'text', text: value }],
});
const image = (assetId: string): PrdImage => ({
  type: 'image',
  attrs: { assetId, align: 'left' },
});
const cell = (...content: QaIncidentNode[]): QaIncidentNode => ({
  type: 'table_cell',
  content,
});

const BODY: QaIncidentNode[] = [
  text('본문 글'),
  image(ASSET.body),
  {
    type: 'bullet_list',
    content: [
      { type: 'list_item', content: [text('목록 글'), image(ASSET.list)] },
    ],
  },
  { type: 'blockquote', content: [text('인용 글'), image(ASSET.quote)] },
  {
    type: 'table',
    content: [
      {
        type: 'table_row',
        content: [
          cell(text('왼쪽 칸')),
          cell(image(ASSET.cell)),
          cell(text('오른쪽 칸')),
        ],
      },
    ],
  },
];

function detail(type: QaIncidentType): QaIncidentDetail {
  return {
    id: '0193f6b0-0000-7000-8000-0000000000e1',
    seq: 1,
    key: 'INC-1',
    type,
    title: '로그인 중단',
    createdBy: PERSON,
    createdAt: AT,
    updatedAt: AT,
    content: {
      info: { period: '2026-12-25 14:00 ~ 14:30 (총 30분)' },
      links: [],
      bugs: [
        {
          bugId: '0193f6b0-0000-7000-8000-0000000000b3',
          seq: 3,
          title: '동의 풀림',
        },
      ],
      sections: QA_INCIDENT_SECTIONS[type].map(({ key }, index) => ({
        id: `0193f6b0-0000-7000-8000-0000000000f${index}`,
        key,
        body: index === 0 ? BODY : [text(`${key} 내용`)],
      })),
    },
  };
}

function wideImage(): string {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, WIDE);
  canvas.getContext('2d')?.fillRect(0, 0, WIDE.width, WIDE.height);
  return canvas.toDataURL('image/png');
}

/** 화면에서 보이는 글, 절 제목과 본문과 문서 정보 */
function visibleTexts(type: QaIncidentType): string[] {
  return [
    '[장애',
    '로그인 중단',
    '2026-12-25 14:00 ~ 14:30 (총 30분)',
    'BUG-3 동의 풀림',
    '본문 글',
    '목록 글',
    '인용 글',
    '왼쪽 칸',
    '오른쪽 칸',
    ...QA_INCIDENT_SECTIONS[type].map(
      ({ title }, index) => `${index + 1}. ${title}`,
    ),
  ];
}

/** PDF로 담으려고 화면 밖에 그린 요소 */
function watchOffscreen(): Set<HTMLElement> {
  const hosts = new Set<HTMLElement>();
  const append = document.body.append.bind(document.body);
  vi.spyOn(document.body, 'append').mockImplementation((...nodes) => {
    nodes.forEach((node) => node instanceof HTMLElement && hosts.add(node));
    append(...nodes);
  });
  return hosts;
}

describe.each(QaIncidentType.options)('%s 파일의 내용', (type) => {
  it('Word에 글과 이미지가 모두 들어가고 이미지가 자리를 넘지 않는다', async () => {
    const made = await exportIncident(
      detail(type),
      IncidentExportFormat.Word,
      () => Promise.resolve(wideImage()),
    );
    expect(made.missingImages).toBe(0);
    const bytes = await made.file.arrayBuffer();
    const xml =
      (await zipEntryText(bytes, zipEntries(bytes), 'word/document.xml')) ?? '';
    const written = new DOMParser().parseFromString(xml, 'application/xml');
    for (const value of visibleTexts(type)) {
      expect(written.documentElement.textContent).toContain(value);
    }
    const widths = [...written.getElementsByTagName('wp:extent')].map(
      (extent) => Math.round(Number(extent.getAttribute('cx')) / EMU_PER_PX),
    );
    expect(widths).toEqual(WORD_WIDTHS);
  });

  it('PDF에 글과 이미지가 모두 그려진다', async () => {
    const hosts = watchOffscreen();
    const made = await exportIncident(
      detail(type),
      IncidentExportFormat.Pdf,
      () => Promise.resolve(wideImage()),
    );
    expect(made.missingImages).toBe(0);
    const pages = [...hosts].find((host) => host.querySelector('header'));
    for (const value of visibleTexts(type)) {
      expect(pages?.textContent).toContain(value);
    }
    const images = [...(pages?.querySelectorAll('img') ?? [])];
    expect(images).toHaveLength(IMAGE_COUNT);
    expect(images.every(({ naturalWidth }) => naturalWidth > 0)).toBe(true);
    vi.restoreAllMocks();
  });

  it('받지 못한 이미지는 자리 표시로 넣고 개수를 알린다', async () => {
    const made = await exportIncident(
      detail(type),
      IncidentExportFormat.Word,
      (id) =>
        id === ASSET.cell
          ? Promise.reject(new Error('없는 파일'))
          : Promise.resolve(wideImage()),
    );
    expect(made.missingImages).toBe(1);
  });
});
