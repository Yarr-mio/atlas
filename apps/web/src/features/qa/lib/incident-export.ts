import {
  type PrdNode,
  QA_INCIDENT_FIELD_NODE,
  QA_INCIDENT_INFO,
  QA_INCIDENT_TYPE_LABEL,
  qaIncidentBugText,
  qaIncidentChosen,
  type QaIncidentDetail,
  qaIncidentFieldText,
  type QaIncidentInfoField,
  type QaIncidentNode,
} from '@polaris/schema';
import { prdExportBlocks } from '@/editors/prd';
import { IncidentExportFormat } from '@/features/qa/lib/incident-labels';
import { blockPlaceholder } from '@/features/qa/lib/incident-placeholder';
import {
  incidentSections,
  incidentTitle,
  infoPlainText,
} from '@/features/qa/lib/incident-view';
import {
  type ExportBlock,
  ExportBlockType,
  type ExportDoc,
  exportImageIds,
  type ExportRun,
  fileNameOf,
} from '@/shared/export';
import {
  type ExportImageUrl,
  loadExportImages,
  writeDocPdf,
  writeDocx,
} from '@/shared/export/make-file';

const CHOICE_GAP = ', ';
const BUG_GAP = '\n';

function paragraph(run: ExportRun): ExportBlock[] {
  return [
    { type: ExportBlockType.Paragraph, runs: run.text === '' ? [] : [run] },
  ];
}

/** 파일에 넣을 문서 정보 값, 체크박스 칸은 고른 보기만 */
function infoText(
  { key, choices, links, bugs }: QaIncidentInfoField,
  content: QaIncidentDetail['content'],
): string {
  if (bugs) {
    return content.bugs.map(qaIncidentBugText).join(BUG_GAP);
  }
  const value = content.info[key];
  if (!choices) {
    return infoPlainText(value, links ? content.links : []);
  }
  const chosen = qaIncidentChosen(value);
  return choices
    .filter((choice) => chosen.includes(choice.key))
    .map(({ label }) => label)
    .join(CHOICE_GAP);
}

/** 안내만 있고 입력이 없는 문단, 파일에 빈 줄로도 남기지 않음 */
function unfilled(node: QaIncidentNode): boolean {
  return (
    blockPlaceholder(node) !== undefined &&
    'content' in node &&
    node.content.length === 0
  );
}

/** 칸을 보이는 글로 바꾼 PRD 블록, 고르지 않은 칸은 제외 */
function withFieldText(nodes: readonly QaIncidentNode[]): PrdNode[] {
  return nodes.flatMap((node): PrdNode[] => {
    if (node.type === QA_INCIDENT_FIELD_NODE) {
      const text = qaIncidentFieldText(node.attrs);
      return text === '' ? [] : [{ type: 'text', text }];
    }
    return 'content' in node
      ? [{ ...node, content: withFieldText(node.content) }]
      : [node];
  });
}

/** 장애 리포트를 내보낼 문서로 바꿈, 회색 안내와 목차 제외 */
export function incidentExportDoc(item: QaIncidentDetail): ExportDoc {
  return {
    title: incidentTitle(item),
    subtitle: `${item.key} / 작성자 ${item.createdBy.name}`,
    blocks: [
      {
        type: ExportBlockType.Table,
        rows: QA_INCIDENT_INFO[item.type].map((field) => ({
          header: false,
          cells: [
            paragraph({ text: field.label, bold: true }),
            paragraph({ text: infoText(field, item.content) }),
          ],
        })),
      },
      ...incidentSections(item).flatMap(({ heading, body }): ExportBlock[] => [
        { type: ExportBlockType.Heading, level: 1, runs: [{ text: heading }] },
        ...prdExportBlocks(
          withFieldText(body.filter((node) => !unfilled(node))),
        ),
      ]),
    ],
  };
}

/** Word 또는 PDF 파일과 이름, 못 읽은 이미지 수 */
export async function exportIncident(
  item: QaIncidentDetail,
  format: IncidentExportFormat,
  resolveImage: ExportImageUrl,
) {
  const doc = incidentExportDoc(item);
  const ids = exportImageIds(doc);
  const images = await loadExportImages(ids, resolveImage);
  const write = format === IncidentExportFormat.Word ? writeDocx : writeDocPdf;
  return {
    file: await write(doc, images),
    name: fileNameOf(
      incidentTitle(item),
      QA_INCIDENT_TYPE_LABEL[item.type],
      format,
    ),
    missingImages: ids.length - images.size,
  };
}
