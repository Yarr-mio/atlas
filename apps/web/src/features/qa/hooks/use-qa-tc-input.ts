import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  applyRemoteValue,
  blurWrite,
  endComposition,
  initialDraft,
  startComposition,
  type QaTcDraft,
} from '@/features/qa/lib/qa-tc-draft';

/** 입력칸 임시값, 조합 중 표시 유지, 변경 없는 종료는 쓰지 않음 */
export function useQaTcInput(
  remote: string,
  onWrite: (value: string) => void,
  maxLength: number,
) {
  const [draft, setDraft] = useState<QaTcDraft>(() => initialDraft(remote));
  const draftRef = useRef(draft);
  const remoteRef = useRef(remote);
  const writeRef = useRef(onWrite);

  useLayoutEffect(() => {
    remoteRef.current = remote;
    writeRef.current = onWrite;
  });

  const update = (next: QaTcDraft) => {
    draftRef.current = next;
    setDraft(next);
  };

  useEffect(() => {
    const next = applyRemoteValue(draftRef.current, remote);
    if (next !== draftRef.current) {
      draftRef.current = next;
      setDraft(next);
    }
  }, [remote]);

  const write = (value: string | null) => {
    if (value !== null && value.length <= maxLength) {
      writeRef.current(value);
    }
  };

  return {
    value: draft.value,
    onChange: (value: string) => {
      const next = value.slice(0, maxLength);
      const current = draftRef.current;
      update({ ...current, value: next });
      if (!current.composing) {
        write(blurWrite(next, remoteRef.current));
      }
    },
    onCompositionStart: () => update(startComposition(draftRef.current)),
    onCompositionEnd: (value: string) => {
      const ended = endComposition(
        draftRef.current,
        value.slice(0, maxLength),
        remoteRef.current,
      );
      update(ended.draft);
      write(ended.write);
    },
    onBlur: (value: string) => {
      if (!draftRef.current.composing) {
        write(blurWrite(value, remoteRef.current));
      }
    },
  };
}
