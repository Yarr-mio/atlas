import type { RefObject } from 'react';
import { SchemaImportDialog } from '@/editors/erd/exchange/components/SchemaImportDialog';
import { useSchemaFile } from '@/editors/erd/exchange/hooks/use-schema-file';
import type { SchemaImportInput } from '@/editors/erd/exchange/hooks/use-schema-import';
import { SCHEMA_ACCEPT } from '@/editors/erd/exchange/lib/schema-file';
import { FilePicker } from '@/ui';

export interface SchemaImportProps extends Omit<SchemaImportInput, 'schema'> {
  /** 도구 모음 · 빈 문서 카드의 `가져오기`가 누르는 파일 칸 */
  inputRef: RefObject<HTMLInputElement | null>;
}

/** 가져오기의 숨은 파일 칸 · 막힌 파일 안내 · 미리보기 창 */
export function SchemaImport({ inputRef, ...input }: SchemaImportProps) {
  const { schema, close, onPicked, message, clearMessage } = useSchemaFile();
  return (
    <>
      <FilePicker
        inputRef={inputRef}
        label="DBML · Prisma 파일"
        accept={SCHEMA_ACCEPT}
        onPicked={(files) => void onPicked(files[0])}
        message={message}
        onDismiss={clearMessage}
      />
      {schema && (
        <SchemaImportDialog {...input} schema={schema} onClose={close} />
      )}
    </>
  );
}
