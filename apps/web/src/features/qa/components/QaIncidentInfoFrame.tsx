import {
  QA_INCIDENT_INFO,
  type QaIncidentInfoField,
  type QaIncidentType,
} from '@polaris/schema';
import type { ReactNode } from 'react';

/** 타입별 문서 정보 표의 틀, 값 칸은 읽기와 편집이 따로 그림 */
export function QaIncidentInfoFrame({
  type,
  renderValue,
}: {
  type: QaIncidentType;
  renderValue: (field: QaIncidentInfoField) => ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-control border border-border">
      <table
        aria-label="문서 정보"
        className="w-full table-fixed border-collapse text-body-sm"
      >
        <tbody>
          {QA_INCIDENT_INFO[type].map((field) => (
            <tr
              key={field.key}
              className="border-b border-border last:border-b-0"
            >
              <th
                scope="row"
                className="w-48 border-r border-border bg-surface-subtle px-3 py-2.5 text-center font-medium text-text-secondary"
              >
                {field.label}
              </th>
              <td className="px-3 py-2.5 break-words text-text">
                {renderValue(field)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
