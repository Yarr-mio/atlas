import { Download, Upload } from 'lucide-react';
import { OpenApiImportDialog } from '@/editors/api-spec/openapi/components/OpenApiImportDialog';
import {
  OpenApiFormat,
  useOpenApiExport,
} from '@/editors/api-spec/openapi/hooks/use-openapi-export';
import { useOpenApiImport } from '@/editors/api-spec/openapi/hooks/use-openapi-import';
import { OPENAPI_ACCEPT } from '@/editors/api-spec/openapi/lib/openapi-file';
import { Button, FilePicker, Menu, MenuItem } from '@/ui';

/** 탭 줄 오른쪽의 `가져오기` · `내보내기`(CM-9) */
export function OpenApiActions({ title }: { title: string }) {
  const file = useOpenApiImport();
  const download = useOpenApiExport(title);
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        leadingIcon={<Upload aria-hidden />}
        onClick={file.choose}
      >
        가져오기
      </Button>
      <Menu
        label="내보내기"
        trigger={(props) => (
          <Button
            size="sm"
            variant="ghost"
            leadingIcon={<Download aria-hidden />}
            {...props}
          >
            내보내기
          </Button>
        )}
      >
        <MenuItem onSelect={() => void download(OpenApiFormat.Yaml)}>
          OpenAPI 3.1 YAML
        </MenuItem>
        <MenuItem onSelect={() => void download(OpenApiFormat.Json)}>
          OpenAPI 3.1 JSON
        </MenuItem>
      </Menu>
      <FilePicker
        inputRef={file.inputRef}
        label="OpenAPI 파일"
        accept={OPENAPI_ACCEPT}
        onPicked={([picked]) => void file.onPicked(picked)}
        message={file.message}
        onDismiss={file.clearMessage}
      />
      {file.picked && (
        <OpenApiImportDialog picked={file.picked} onClose={file.close} />
      )}
    </>
  );
}
