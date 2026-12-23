import { useCallback, useRef, useState } from 'react';
import {
  NOT_UTF8_MESSAGE,
  type PickedSchema,
  readSchemaFile,
  schemaFileProblem,
} from '@/editors/erd/exchange/lib/schema-file';

/** 스키마 파일 고르기: 크기 · 종류 · 인코딩을 막고 통과하면 읽어 둔다. 문서는 건드리지 않는다 */
export function useSchemaFile() {
  const [schema, setSchema] = useState<PickedSchema | null>(null);
  /** 마지막으로 고른 차례. 먼저 고른 파일이 늦게 읽혀도 덮지 않는다 */
  const turn = useRef(0);
  const [message, setMessage] = useState<string>();
  const onPicked = useCallback(async (file: File | undefined) => {
    if (!file) {
      return;
    }
    const problem = schemaFileProblem(file);
    setMessage(problem ?? undefined);
    turn.current += 1;
    const mine = turn.current;
    if (problem === null) {
      const read = await readSchemaFile(file);
      if (mine === turn.current) {
        setSchema(read);
        setMessage(read ? undefined : NOT_UTF8_MESSAGE);
      }
    }
  }, []);
  const close = useCallback(() => {
    turn.current += 1;
    setSchema(null);
  }, []);
  const clearMessage = useCallback(() => setMessage(undefined), []);
  return { schema, close, onPicked, message, clearMessage };
}
