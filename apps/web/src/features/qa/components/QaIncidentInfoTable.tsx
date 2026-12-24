import {
  QA_INCIDENT_INFO,
  type QaIncidentChoice,
  qaIncidentChosen,
  type QaIncidentInfo,
  type QaIncidentType,
} from '@polaris/schema';
import { Square, SquareCheck } from 'lucide-react';

function Choices({
  choices,
  value,
}: {
  choices: readonly QaIncidentChoice[];
  value: string | undefined;
}) {
  const chosen = qaIncidentChosen(value);
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {choices.map(({ key, label }) => {
        const checked = chosen.includes(key);
        return (
          <li key={key} className="flex items-center gap-1.5">
            {checked ? (
              <SquareCheck
                role="img"
                aria-label="선택함"
                className="size-4 text-icon-accent"
              />
            ) : (
              <Square
                role="img"
                aria-label="선택 안 함"
                className="size-4 text-icon"
              />
            )}
            {label}
          </li>
        );
      })}
    </ul>
  );
}

/** 타입별 문서 정보 표 */
export function QaIncidentInfoTable({
  type,
  info,
}: {
  type: QaIncidentType;
  info: QaIncidentInfo;
}) {
  return (
    <div className="overflow-hidden rounded-control border border-border">
      <table
        aria-label="문서 정보"
        className="w-full table-fixed border-collapse text-body-sm"
      >
        <tbody>
          {QA_INCIDENT_INFO[type].map(
            ({ key, label, choices, placeholder }) => (
              <tr key={key} className="border-b border-border last:border-b-0">
                <th
                  scope="row"
                  className="w-48 border-r border-border bg-surface-subtle px-3 py-2.5 text-left font-medium text-text-secondary"
                >
                  {label}
                </th>
                <td className="px-3 py-2.5 break-words text-text">
                  {choices ? (
                    <Choices choices={choices} value={info[key]} />
                  ) : (
                    info[key] || (
                      <span className="text-text-placeholder">
                        {placeholder}
                      </span>
                    )
                  )}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
