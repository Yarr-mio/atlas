import { Button } from '@/ui';

const TITLE = '다른 사람이 먼저 바꿨습니다. 쓰던 글은 그대로 두었습니다.';
const CURRENT = '지금 값';
const EMPTY = '(비어 있음)';

export interface TextConflictProps {
  /** 서버의 지금 값 */
  current: string;
  busy: boolean;
  onKeepMine: () => void;
  onTakeCurrent: () => void;
}

/** 저장 충돌(S-8): 지금 값을 보여 주고 내 글로 저장할지 지금 값을 쓸지 고르게 한다 */
export function TextConflict({
  current,
  busy,
  onKeepMine,
  onTakeCurrent,
}: TextConflictProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-control border border-border-danger bg-danger-subtle p-3"
    >
      <p className="text-body-sm font-medium text-text">{TITLE}</p>
      <div className="flex flex-col gap-1">
        <span className="text-caption text-text-tertiary">{CURRENT}</span>
        <p className="max-h-40 overflow-auto rounded-sm bg-surface p-2 text-body-sm break-words whitespace-pre-wrap text-text">
          {current === '' ? EMPTY : current}
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onTakeCurrent}>
          지금 값 쓰기
        </Button>
        <Button size="sm" disabled={busy} onClick={onKeepMine}>
          내 글로 저장
        </Button>
      </div>
    </div>
  );
}
