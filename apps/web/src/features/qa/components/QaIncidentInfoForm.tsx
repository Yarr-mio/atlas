import {
  selectQaIncidentInfo,
  setQaIncidentInfo,
  toggleQaIncidentChoice,
} from '@polaris/doc-model';
import {
  type QaIncidentChoice,
  qaIncidentChosen,
  type QaIncidentInfoField,
  type QaIncidentType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { QaIncidentBugField } from '@/features/qa/components/QaIncidentBugField';
import { QaIncidentInfoFrame } from '@/features/qa/components/QaIncidentInfoFrame';
import { QaIncidentInfoInput } from '@/features/qa/components/QaIncidentInfoInput';
import { QaIncidentLinks } from '@/features/qa/components/QaIncidentLinks';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';
import { Checkbox } from '@/ui/Choice';

function ChoiceInputs({
  label,
  choices,
  value,
  onToggle,
}: {
  label: string;
  choices: readonly QaIncidentChoice[];
  value: string | undefined;
  onToggle: (choice: string) => void;
}) {
  const chosen = qaIncidentChosen(value);
  return (
    <div role="group" aria-label={label} className="-mx-2 -my-1 flex flex-wrap">
      {choices.map((choice) => (
        <Checkbox
          key={choice.key}
          checked={chosen.includes(choice.key)}
          onChange={() => onToggle(choice.key)}
        >
          {choice.label}
        </Checkbox>
      ))}
    </div>
  );
}

export interface QaIncidentInfoFormProps {
  ws: string;
  projectKey: string;
  doc: Y.Doc;
  type: QaIncidentType;
  undoOrigin: UndoOrigin;
}

/** 바로 고치는 문서 정보 표, 입력과 체크는 즉시 문서에 반영 */
export function QaIncidentInfoForm({
  ws,
  projectKey,
  doc,
  type,
  undoOrigin,
}: QaIncidentInfoFormProps) {
  const info = useDocSelector(doc, selectQaIncidentInfo);
  const renderValue = (field: QaIncidentInfoField) => {
    const { key, label, choices, links, bugs } = field;
    if (bugs) {
      return (
        <QaIncidentBugField
          ws={ws}
          projectKey={projectKey}
          doc={doc}
          undoOrigin={undoOrigin}
        />
      );
    }
    return choices ? (
      <ChoiceInputs
        label={label}
        choices={choices}
        value={info[key]}
        onToggle={(choice) =>
          toggleQaIncidentChoice(doc, { type, key, choice }, undoOrigin)
        }
      />
    ) : (
      <div className="flex flex-col gap-2">
        <QaIncidentInfoInput
          field={field}
          value={info[key] ?? ''}
          onWrite={(value) => setQaIncidentInfo(doc, key, value, undoOrigin)}
        />
        {links && (
          <QaIncidentLinks
            ws={ws}
            projectKey={projectKey}
            doc={doc}
            undoOrigin={undoOrigin}
          />
        )}
      </div>
    );
  };
  return <QaIncidentInfoFrame type={type} renderValue={renderValue} />;
}
