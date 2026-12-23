import { useCallback, useState } from 'react';
import {
  type PickedSchema,
  readSchemaFile,
  schemaFileProblem,
} from '@/editors/erd/exchange/lib/schema-file';

/** 스키마 파일 고르기: 크기 · 종류를 먼저 막고 통과하면 읽어 둔다. 문서는 건드리지 않는다 */
export function useSchemaFile() {
  const [schema, setSchema] = useState<PickedSchema | null>(null);
  const [message, setMessage] = useState<string>();
  const onPicked = useCallback(async (file: File | undefined) => {
    if (!file) {
      return;
    }
    const problem = schemaFileProblem(file);
    setMessage(problem ?? undefined);
    if (problem === null) {
      setSchema(await readSchemaFile(file));
    }
  }, []);
  const close = useCallback(() => setSchema(null), []);
  const clearMessage = useCallback(() => setMessage(undefined), []);
  return { schema, close, onPicked, message, clearMessage };
}
