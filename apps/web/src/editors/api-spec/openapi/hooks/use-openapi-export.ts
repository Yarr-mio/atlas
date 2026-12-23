import { writeOpenApi } from '@polaris/doc-model';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { yamlText } from '@/editors/api-spec/openapi/lib/openapi-text';
import { downloadFile, fileNameOf } from '@/shared/export';

export const OpenApiFormat = { Json: 'json', Yaml: 'yaml' } as const;
export type OpenApiFormat = (typeof OpenApiFormat)[keyof typeof OpenApiFormat];

const MIME: Readonly<Record<OpenApiFormat, string>> = {
  json: 'application/json',
  yaml: 'application/yaml',
};
const FALLBACK_NAME = 'openapi';
const INDENT = 2;

/** 지금 명세를 OpenAPI 3.1 파일로 내려받는다(CM-9) */
export function useOpenApiExport(title: string) {
  const { spec } = useApiSpec();
  return async (format: OpenApiFormat) => {
    const document = writeOpenApi(spec, title);
    const text =
      format === OpenApiFormat.Json
        ? JSON.stringify(document, null, INDENT)
        : await yamlText(document);
    downloadFile(
      new Blob([text], { type: MIME[format] }),
      fileNameOf(title, FALLBACK_NAME, format),
    );
  };
}
