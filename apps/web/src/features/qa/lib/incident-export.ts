import {
  type PrdNode,
  QA_INCIDENT_INFO,
  QA_INCIDENT_TYPE_LABEL,
  type QaIncidentDetail,
  type QaIncidentInfoField,
  qaIncidentChosen,
} from '@polaris/schema';
import { prdExportBlocks } from '@/editors/prd';
import { IncidentExportFormat } from '@/features/qa/lib/incident-labels';
import { blockPlaceholder } from '@/features/qa/lib/incident-placeholder';
import {
  incidentSections,
  incidentTitle,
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

const CHECKED = '[x]';
const UNCHECKED = '[ ]';
const CHOICE_GAP = '   ';

function paragraph(run: ExportRun): ExportBlock[] {
  return [
    { type: ExportBlockType.Paragraph, runs: run.text === '' ? [] : [run] },
  ];
}

function infoText(
  { choices }: QaIncidentInfoField,
  value: string | undefined,
): string {
  if (!choices) {
    return value ?? '';
  }
  const chosen = qaIncidentChosen(value);
  return choices
    .map(
      ({ key, label }) =>
        `${chosen.includes(key) ? CHECKED : UNCHECKED} ${label}`,
    )
    .join(CHOICE_GAP);
}

/** 안내만 있고 입력이 없는 문단, 파일에 빈 줄로도 남기지 않음 */
function unfilled(node: PrdNode): boolean {
  return (
    blockPlaceholder(node) !== undefined &&
    'content' in node &&
    node.content.length === 0
  );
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
            paragraph({ text: infoText(field, item.content.info[field.key]) }),
          ],
        })),
      },
      ...incidentSections(item).flatMap(({ heading, body }): ExportBlock[] => [
        { type: ExportBlockType.Heading, level: 1, runs: [{ text: heading }] },
        ...prdExportBlocks(body.filter((node) => !unfilled(node))),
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
