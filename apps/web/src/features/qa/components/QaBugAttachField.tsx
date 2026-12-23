import { ASSET_IMAGE_MIME_TYPES } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useRef } from 'react';
import { QaPickChip } from '@/features/qa/components/QaPickChip';
import type { QaBugFormAttachment } from '@/features/qa/lib/bug-form';
import { useAssetUpload } from '@/shared/use-asset-upload';
import { Button, FilePicker } from '@/ui';

const ACCEPT = ASSET_IMAGE_MIME_TYPES.join(',');

function attachPicked(
  files: readonly File[],
  value: readonly QaBugFormAttachment[],
  upload: (file: File) => Promise<{ id: string } | undefined>,
  onChange: (next: QaBugFormAttachment[]) => void,
) {
  const file = files[0];
  if (!file) {
    return;
  }
  void upload(file).then((asset) => {
    if (!asset || value.some((item) => item.assetId === asset.id)) {
      return;
    }
    onChange([...value, { assetId: asset.id, fileName: file.name }]);
  });
}

/** 리포트 첨부 칩과 파일 고르기 */
export function QaBugAttachField({
  ws,
  projectKey,
  value,
  onChange,
}: {
  ws: string;
  projectKey: string;
  value: readonly QaBugFormAttachment[];
  onChange: (next: QaBugFormAttachment[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useAssetUpload({ ws, projectKey });
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">첨부</span>
      <div className="flex flex-wrap items-center gap-2">
        {value.map((item) => (
          <QaPickChip
            key={item.assetId}
            label={item.fileName}
            removeLabel={`${item.fileName} 첨부에서 빼기`}
            onRemove={() =>
              onChange(value.filter((file) => file.assetId !== item.assetId))
            }
          />
        ))}
        <Button
          variant="secondary"
          size="sm"
          disabled={upload.busy}
          onClick={() => inputRef.current?.click()}
        >
          <Plus aria-hidden />
          첨부
        </Button>
      </div>
      <FilePicker
        inputRef={inputRef}
        label="첨부 파일"
        accept={ACCEPT}
        message={upload.message}
        onDismiss={upload.clearMessage}
        onPicked={(files) =>
          attachPicked(files, value, upload.upload, onChange)
        }
      />
    </div>
  );
}
