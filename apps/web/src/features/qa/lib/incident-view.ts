import {
  type PrdNode,
  QA_INCIDENT_SECTIONS,
  type QaIncident,
  type QaIncidentDetail,
} from '@polaris/schema';
import { QA_INCIDENT_TITLE_PREFIX } from '@/features/qa/lib/incident-labels';

export interface IncidentSectionView {
  readonly id: string;
  readonly heading: string;
  readonly body: readonly PrdNode[];
}

/** 타입 이름을 앞에 붙인 문서 제목 */
export function incidentTitle(
  item: Pick<QaIncident, 'type' | 'title'>,
): string {
  return `${QA_INCIDENT_TITLE_PREFIX[item.type]} ${item.title}`;
}

/** 번호를 붙인 절 목록, 화면과 내보내기 공용 */
export function incidentSections(
  item: QaIncidentDetail,
): IncidentSectionView[] {
  return QA_INCIDENT_SECTIONS[item.type].flatMap(({ key, title }, index) =>
    item.content.sections
      .filter((section) => section.key === key)
      .map(({ id, body }) => ({ id, heading: `${index + 1}. ${title}`, body })),
  );
}
