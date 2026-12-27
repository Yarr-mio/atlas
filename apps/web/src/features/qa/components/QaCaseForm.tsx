import type { DevDocTree, Member } from '@polaris/schema';
import { type KeyboardEvent, useRef } from 'react';
import { CreateQaCaseFields } from '@/features/qa/components/CreateQaCaseFields';
import type { CreateQaCaseForm } from '@/features/qa/lib/create-input';

const ENTER = 'Enter';

function composingEnter(event: KeyboardEvent<HTMLFormElement>): boolean {
  return event.key === ENTER && event.nativeEvent.isComposing;
}

export interface QaCaseFormProps {
  id: string;
  ws: string;
  projectKey: string;
  form: CreateQaCaseForm;
  members: readonly Member[];
  autoIds: readonly string[];
  tree: DevDocTree | undefined;
  message: string | undefined;
  onChange: (next: CreateQaCaseForm) => void;
  onSubmit: () => void;
}

/** 한글 조합 중 Enter를 막는 만들기 창과 수정 창의 공통 폼 */
export function QaCaseForm({
  id,
  message,
  onSubmit,
  ...fields
}: QaCaseFormProps) {
  const composingRef = useRef(false);
  return (
    <form
      id={id}
      onSubmit={(event) => {
        event.preventDefault();
        if (!composingRef.current) {
          onSubmit();
        }
      }}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={() => {
        composingRef.current = false;
      }}
      onKeyDown={(event) => {
        if (
          composingEnter(event) ||
          (event.key === ENTER && composingRef.current)
        ) {
          event.preventDefault();
        }
      }}
    >
      <CreateQaCaseFields {...fields} />
      {message && (
        <p role="alert" className="mt-3 text-body-sm text-text-danger">
          {message}
        </p>
      )}
    </form>
  );
}
