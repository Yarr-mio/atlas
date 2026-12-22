import { qaTcEnvResultValue, type QaTcResult } from '@polaris/schema';
import { QaTcResultSelect } from '@/features/qa/components/QaTcResultSelect';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';

export interface QaTcEnvCellProps {
  label: string;
  value: string;
  readOnly: boolean;
  location: QaTcLocation;
  peers: readonly QaTcPeerSelection[];
  onLocate: (location: QaTcLocation | null) => void;
  onChange: (value: string) => void;
  point: QaTcPoint;
}

/** 환경별 결과 선택 셀, 알 수 없는 값은 원문과 확인 필요 표시 */
export function QaTcEnvCell(props: QaTcEnvCellProps) {
  const parsed = qaTcEnvResultValue(props.value);
  const unknown = parsed === undefined;
  const value: QaTcResult | null = unknown ? null : parsed;
  return (
    <QaTcResultSelect
      label={props.label}
      value={value}
      unknownText={unknown ? props.value : undefined}
      readOnly={props.readOnly}
      location={props.location}
      peers={props.peers}
      onLocate={props.onLocate}
      onChange={(next) => props.onChange(next ?? '')}
      point={props.point}
    />
  );
}
