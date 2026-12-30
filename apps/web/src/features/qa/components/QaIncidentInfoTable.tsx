import {
  type QaIncidentChoice,
  qaIncidentChosen,
  type QaIncidentContent,
  type QaIncidentInfoField,
  type QaIncidentType,
} from '@polaris/schema';
import { Square, SquareCheck } from 'lucide-react';
import { QaMentionText } from '@/features/qa/components/QaMentionText';
import { infoView } from '@/features/qa/lib/incident-view';
import { QaIncidentBugLinks } from '@/features/qa/components/QaIncidentBugLinks';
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
  ws,
  projectKey,
  type,
  content: { info, links, bugs },
}: {
  ws: string;
  projectKey: string;
  type: QaIncidentType;
  content: Pick<QaIncidentContent, 'info' | 'links' | 'bugs'>;
}) {
  const renderValue = (field: QaIncidentInfoField) => {
    const value = info[field.key];
    if (field.bugs) {
      return <QaIncidentBugLinks ws={ws} projectKey={projectKey} bugs={bugs} />;
    }
    if (field.choices) {
      return <Choices choices={field.choices} value={value} />;
    }
    const view = infoView(value, field.links ? links : []);
    return view.text === '' ? (
      <span className="text-caption text-text-placeholder">
        {field.placeholder}
      </span>
    ) : (
      <QaMentionText view={view} linked />
    );
  };
  return <QaIncidentInfoFrame type={type} renderValue={renderValue} />;
}
