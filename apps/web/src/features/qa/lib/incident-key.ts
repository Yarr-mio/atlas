import { QA_INCIDENT_SEQ_MAX } from '@polaris/schema';

const INCIDENT_KEY_PATTERN = /^INC-([1-9]\d*)$/;

/** 주소의 INC 번호를 seq로 읽음, 형식이 다르면 null */
export function parseQaIncidentKey(value: string): number | null {
  const seq = Number(INCIDENT_KEY_PATTERN.exec(value)?.[1]);
  return Number.isInteger(seq) && seq <= QA_INCIDENT_SEQ_MAX ? seq : null;
}
