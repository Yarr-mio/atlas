import { QaTcColumnType } from '@polaris/schema';
import { qaTcApplyFormat } from '@/features/qa/lib/qa-tc-cell-format';
import {
  QA_TC_PERSON_AT,
  QaTcSlashKind,
  type QaTcSlashPick,
} from '@/features/qa/lib/qa-tc-slash';

/** `/` 선택 뒤 칸 값과 열 종류 */
export function qaTcSlashWrite(
  pick: QaTcSlashPick,
  setType: (type: QaTcColumnType) => void,
): string {
  if (pick.kind === QaTcSlashKind.format) {
    return qaTcApplyFormat(pick.id);
  }
  setType(pick.type);
  return pick.type === QaTcColumnType.person ? QA_TC_PERSON_AT : '';
}
