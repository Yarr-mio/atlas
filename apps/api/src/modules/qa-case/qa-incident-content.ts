import { qaIncidentJson, seedQaIncident } from '@polaris/doc-model';
import {
  QaIncidentContent,
  type QaIncidentInfo,
  qaIncidentKey,
  QaIncidentType,
} from '@polaris/schema';
import * as Y from 'yjs';

const TEMPLATE_ORIGIN = 'template';

/** 서버가 아는 문서 정보, 나머지는 빈 칸 */
function knownInfo(input: {
  type: QaIncidentType;
  seq: number;
  author: string;
  writtenOn: string;
}): QaIncidentInfo {
  return input.type === QaIncidentType.enum.report
    ? {
        doc_number: qaIncidentKey(input.seq),
        author: `${input.writtenOn} / ${input.author}`,
      }
    : {};
}

/** 템플릿을 채운 새 문서의 Y.Doc 상태 */
export function newIncidentState(
  input: Parameters<typeof knownInfo>[0],
): Uint8Array<ArrayBuffer> {
  const doc = new Y.Doc();
  try {
    seedQaIncident(
      doc,
      { type: input.type, info: knownInfo(input) },
      TEMPLATE_ORIGIN,
    );
    return new Uint8Array(Y.encodeStateAsUpdate(doc));
  } finally {
    doc.destroy();
  }
}

/** 저장된 Y.Doc 상태를 화면 응답 본문으로 읽음 */
export function incidentContent(
  state: Uint8Array,
  type: QaIncidentType,
): QaIncidentContent {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, new Uint8Array(state));
    return QaIncidentContent.parse(qaIncidentJson(doc, type));
  } finally {
    doc.destroy();
  }
}
