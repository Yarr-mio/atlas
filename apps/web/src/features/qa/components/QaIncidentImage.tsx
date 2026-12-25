import type { PrdImage } from '@polaris/schema';
import { useEffect, useState } from 'react';
import type { AssetUrlResolver } from '@/shared/asset-url-cache';

const ALT = '본문 이미지';
const FAILED = '이미지를 불러오지 못했습니다';

const ALIGN_CLASS = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end',
} as const;

/** 읽기 전용 본문 이미지, 정렬과 너비는 편집기와 같음 */
export function QaIncidentImage({
  attrs: { assetId, width, align = 'left' },
  resolveUrl,
}: {
  attrs: PrdImage['attrs'];
  resolveUrl: AssetUrlResolver;
}) {
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    resolveUrl(assetId).then(
      (next) => {
        if (active) {
          setUrl(next);
        }
      },
      () => {
        if (active) {
          setFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [assetId, resolveUrl]);
  return (
    <div className={`flex ${ALIGN_CLASS[align]}`}>
      {failed ? (
        <span className="text-body-sm text-text-tertiary">{FAILED}</span>
      ) : (
        url && (
          <img
            src={url}
            alt={ALT}
            style={{ width }}
            className="block max-w-full rounded-sm"
            onError={() => setFailed(true)}
          />
        )
      )}
    </div>
  );
}
