import { readableBlocks } from '@polaris/doc-model';
import {
  type PrdNode,
  QA_INCIDENT_FIELD_NODE,
  QA_INCIDENT_INFO,
  QA_INCIDENT_SECTIONS,
  qaIncidentBugText,
  qaIncidentChosen,
  type QaIncidentDetail,
  qaIncidentFieldText,
  type QaIncidentInfoField,
  type QaIncidentNode,
} from '@polaris/schema';

const GAP = ', ';
const EMPTY = '(비어 있음)';

/** 본문의 입력 칸을 보이는 글로 바꾼 블록 */
function withFieldText(nodes: readonly QaIncidentNode[]): PrdNode[] {
  return nodes.map((node): PrdNode => {
    if (node.type === QA_INCIDENT_FIELD_NODE) {
      return { type: 'text', text: qaIncidentFieldText(node.attrs) };
    }
    return 'content' in node
      ? { ...node, content: withFieldText(node.content) }
      : node;
  });
}

function infoText(
  { key, choices, links, bugs }: QaIncidentInfoField,
  content: QaIncidentDetail['content'],
): string {
  if (bugs) {
    return content.bugs.map(qaIncidentBugText).join(GAP);
  }
  const value = content.info[key] ?? '';
  if (choices) {
    const chosen = qaIncidentChosen(value);
    return choices
      .filter((choice) => chosen.includes(choice.key))
      .map(({ label }) => label)
      .join(GAP);
  }
  const labels = links ? content.links.map(({ label }) => label) : [];
  return [value.trim(), ...labels].filter((part) => part !== '').join(GAP);
}

/** 장애 리포트의 문서 정보와 절을 화면 순서대로 옮긴 글 */
export function incidentText({ type, content }: QaIncidentDetail): string {
  const info = QA_INCIDENT_INFO[type].map(
    (field) => `- ${field.label}: ${infoText(field, content) || EMPTY}`,
  );
  const sections = QA_INCIDENT_SECTIONS[type].flatMap(({ key, title }, index) =>
    content.sections
      .filter((section) => section.key === key)
      .map(
        ({ body }) =>
          `## ${index + 1}. ${title}\n${readableBlocks(withFieldText(body)) ?? EMPTY}`,
      ),
  );
  return [`## 문서 정보\n${info.join('\n')}`, ...sections].join('\n\n');
}
