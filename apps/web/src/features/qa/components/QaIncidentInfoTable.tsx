import {
  type QaIncidentChoice,
  qaIncidentChosen,
  type QaIncidentContent,
  type QaIncidentType,
} from '@polaris/schema';
import { Square, SquareCheck } from 'lucide-react';
import { infoPlainText } from '@/features/qa/lib/incident-view';
import { QaIncidentInfoFrame } from '@/features/qa/components/QaIncidentInfoFrame';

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
  content: { info, links },
}: {
  type: QaIncidentType;
  content: Pick<QaIncidentContent, 'info' | 'links'>;
}) {
  return (
    <QaIncidentInfoFrame
      type={type}
      renderValue={({ key, choices, placeholder, ...field }) =>
        choices ? (
          <Choices choices={choices} value={info[key]} />
        ) : (
          infoPlainText(info[key], field.links ? links : []) || (
            <span className="text-caption text-text-placeholder">
              {placeholder}
            </span>
          )
        )
      }
    />
  );
}
