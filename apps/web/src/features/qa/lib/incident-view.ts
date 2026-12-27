import {
  QA_INCIDENT_SECTIONS,
  type QaIncident,
  type QaIncidentDetail,
  type QaIncidentLink,
  type QaIncidentNode,
  type QaIncidentSectionKey,
  type QaIncidentType,
} from '@polaris/schema';
import {
  mentionView,
  type QaTcMentionView,
} from '@/features/qa/lib/qa-tc-mention';
import { withoutDanglingGap } from '@/features/qa/lib/incident-time';
import { QA_INCIDENT_TITLE_PREFIX } from '@/features/qa/lib/incident-labels';

const LINK_GAP = ', ';

/** 읽기 화면의 문서 정보 칸, 멘션 자리와 뒤에 이어 붙인 연결 이름 */
export function infoView(
  value: string | undefined,
  links: readonly QaIncidentLink[],
): QaTcMentionView {
  const { text, mentions } = mentionView(value ?? '');
  return {
    text: [withoutDanglingGap(text), ...links.map(({ label }) => label)]
      .filter((part) => part !== '')
      .join(LINK_GAP),
    mentions,
  };
}

/** 파일에 넣을 문서 정보 칸, 멘션은 이름만 남김 */
export function infoPlainText(
  value: string | undefined,
  links: readonly QaIncidentLink[],
): string {
  const { text, mentions } = infoView(value, links);
  let plain = '';
  let cursor = 0;
  for (const { start, end, name } of mentions) {
    plain += text.slice(cursor, start) + name;
    cursor = end;
  }
  return (plain + text.slice(cursor)).trimEnd();
}

export interface IncidentSectionHead {
  readonly id: string;
  /** 번호를 붙인 절 제목 */
  readonly heading: string;
}

export interface IncidentSectionView extends IncidentSectionHead {
  readonly body: readonly QaIncidentNode[];
}

/** 타입 이름을 앞에 붙인 문서 제목 */
export function incidentTitle(
  item: Pick<QaIncident, 'type' | 'title'>,
): string {
  return `${QA_INCIDENT_TITLE_PREFIX[item.type]} ${item.title}`;
}

/** 타입의 절 순서대로 번호와 제목을 붙임 */
export function incidentHeadings<
  Section extends { readonly id: string; readonly key: QaIncidentSectionKey },
>(
  type: QaIncidentType,
  sections: readonly Section[],
): (Section & IncidentSectionHead)[] {
  return QA_INCIDENT_SECTIONS[type].flatMap(({ key, title }, index) =>
    sections
      .filter((section) => section.key === key)
      .map((section) => ({ ...section, heading: `${index + 1}. ${title}` })),
  );
}

/** 저장된 내용의 절 목록, 읽기 화면과 내보내기 공용 */
export function incidentSections(
  item: QaIncidentDetail,
): IncidentSectionView[] {
  return incidentHeadings(item.type, item.content.sections);
}
