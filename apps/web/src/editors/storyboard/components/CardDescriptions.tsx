import { pinLabel, type ScreenDescriptionView } from '@polaris/doc-model';
import { Plus } from 'lucide-react';
import { CanvasFocusKind } from '@/editors/design-canvas';
import { useStoryboardContext } from '@/editors/storyboard/hooks/storyboard-context';
import { Button } from '@/ui';

const UNTITLED = '제목 없음';

/** 번호 원(SB-5): 누르면 디자인 캔버스에서 그 핀을 골라 보여 준다 */
function NumberButton({
  description,
  frameId,
}: {
  description: ScreenDescriptionView & { number: number };
  frameId: string;
}) {
  const { openCanvas } = useStoryboardContext();
  const label = pinLabel(description.number);
  return (
    <button
      type="button"
      aria-label={`디스크립션 ${label} 캔버스에서 보기`}
      className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-tiny font-semibold text-text-inverse hover:bg-accent-hover"
      onClick={() =>
        openCanvas({
          kind: CanvasFocusKind.Pin,
          frameId,
          descriptionId: description.id,
        })
      }
    >
      {label}
    </button>
  );
}

function DescriptionRow({
  description,
  frameId,
}: {
  description: ScreenDescriptionView;
  frameId: string;
}) {
  const { number } = description;
  return (
    <li className="flex gap-2 border-b border-border-subtle py-3">
      {number !== null && (
        <NumberButton
          description={{ ...description, number }}
          frameId={frameId}
        />
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body font-medium text-text">
          {description.title || UNTITLED}
        </p>
        {description.body && (
          <p className="text-body-sm whitespace-pre-wrap text-text-secondary">
            {description.body}
          </p>
        )}
      </div>
    </li>
  );
}

export interface CardDescriptionsProps {
  frameId: string;
  descriptions: readonly ScreenDescriptionView[];
}

/**
 * 카드 오른쪽 디스크립션 목록(SB-1): 화면 디스크립션이 맨 위에 번호 없이, 그 뒤 번호 순. 아래 `＋ 디스크립션 추가`는
 * 디자인 캔버스로 가서 쓴다(SB-9, 스토리보드 안에서 바로 쓰지 않는다)
 */
export function CardDescriptions({
  frameId,
  descriptions,
}: CardDescriptionsProps) {
  const { openCanvas } = useStoryboardContext();
  return (
    <section aria-label="디스크립션" className="flex min-w-0 flex-col">
      <h4 className="border-b border-border-subtle pb-2 text-caption text-text-secondary">
        디스크립션 {descriptions.length}
      </h4>
      <ul className="flex flex-col">
        {descriptions.map((description) => (
          <DescriptionRow
            key={description.id}
            description={description}
            frameId={frameId}
          />
        ))}
      </ul>
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<Plus aria-hidden />}
        className="mt-2 self-start"
        onClick={() => openCanvas({ kind: CanvasFocusKind.Describe, frameId })}
      >
        디스크립션 추가
      </Button>
    </section>
  );
}
