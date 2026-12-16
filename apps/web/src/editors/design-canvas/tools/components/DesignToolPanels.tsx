import { CanvasTopBar } from '@/editors/design-canvas/tools/components/CanvasTopBar';
import { DesignToolbar } from '@/editors/design-canvas/tools/components/DesignToolbar';
import { DrawOverlay } from '@/editors/design-canvas/tools/components/DrawOverlay';
import { EmptyCanvas } from '@/editors/design-canvas/tools/components/EmptyCanvas';
import { PinToolOverlay } from '@/editors/design-canvas/tools/components/PinToolOverlay';
import { TextEditorOverlay } from '@/editors/design-canvas/tools/components/TextEditorOverlay';
import { ASSET_IMAGE_MIME_TYPES } from '@polaris/schema';
import type { ReactNode, RefObject } from 'react';
import { type CanvasView, visibleCenter } from '@/editors/canvas';
import type { DesignToolState } from '@/editors/design-canvas/tools/hooks/use-design-canvas-tools';
import type { DrawGesture } from '@/editors/design-canvas/tools/hooks/use-draw';
import { imageFiles } from '@/editors/design-canvas/tools/hooks/use-image-insert';
import { DesignTool } from '@/editors/design-canvas/tools/lib/design-tools';
import { FilePicker } from '@/ui';

const IMAGE_ACCEPT = ASSET_IMAGE_MIME_TYPES.join(',');

/**
 * 캔버스 위에 그리는 도구 화면(공통 캔버스 panels): 그리기 · 번호 핀 덮개 · 텍스트 입력칸 · 빈 캔버스 안내 ·
 * 오른쪽 위 막대 · 아래 가운데 도구 모음 · 이미지 파일 고르기
 */
export interface DesignToolPanelsProps {
  tools: DesignToolState;
  viewRef: RefObject<CanvasView | null>;
  pickerRef: RefObject<HTMLInputElement | null>;
  /** 오른쪽 위 막대 맨 앞 `UI 에셋` */
  topBarAssets?: ReactNode;
  /** 오른쪽 위 막대 뒤에 붙일 것(`▶ 미리보기` · `?` 단축키 표) */
  topBarExtra?: ReactNode;
  /** 번호 핀 도구로 누른 요소(DS-2). 핀을 붙였으면 true(그때만 선택 도구로 돌아간다) */
  onPin: (nodeId: string) => boolean;
}

/** 고른 도구가 캔버스 포인터를 받는 덮개: 그리기 · 텍스트 자리(DrawOverlay) · 번호 핀(PinToolOverlay) */
function PointerOverlays({
  tools: { tool, text, creators },
  onPin,
}: Pick<DesignToolPanelsProps, 'tools' | 'onPin'>) {
  const onGesture = (gesture: DrawGesture) => {
    if (tool.drawing === DesignTool.Text) {
      tool.reset();
      text.startNew(gesture.start);
    } else if (tool.drawing) {
      creators.draw(tool.drawing, gesture);
    }
  };
  return (
    <>
      {tool.drawing && (
        <DrawOverlay tool={tool.drawing} onGesture={onGesture} />
      )}
      {tool.tool === DesignTool.Pin && (
        <PinToolOverlay
          onPick={(nodeId) => {
            if (onPin(nodeId)) {
              tool.reset();
            }
          }}
        />
      )}
    </>
  );
}

export function DesignToolPanels({
  tools,
  viewRef,
  pickerRef,
  topBarAssets,
  topBarExtra,
  onPin,
}: DesignToolPanelsProps) {
  const { tool, text, image, creators } = tools;
  const draft = text.draft;
  return (
    <>
      <PointerOverlays tools={tools} onPin={onPin} />
      {draft && (
        <TextEditorOverlay
          key={`${draft.id ?? 'new'}:${draft.at.x}:${draft.at.y}`}
          draft={draft}
          onDone={text.finish}
        />
      )}
      {tools.empty && <EmptyCanvas onAddFrame={creators.addFrame} />}
      <CanvasTopBar assets={topBarAssets} extra={topBarExtra} />
      <DesignToolbar
        tool={tool.tool}
        onTool={tools.choose}
        onAddFrame={creators.addFrame}
        onPickImage={tools.pickImage}
      />
      <FilePicker
        inputRef={pickerRef}
        label="이미지 파일"
        accept={IMAGE_ACCEPT}
        multiple
        message={image.message}
        onDismiss={image.clearMessage}
        onPicked={(files) => {
          const at = visibleCenter(viewRef.current);
          if (at) {
            image.insert(imageFiles(files), at);
          }
        }}
      />
    </>
  );
}
