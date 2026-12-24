import type { CanvasNodeView } from '@polaris/doc-model';
import type { PanelPosition } from '@xyflow/react';
import type { ReactNode, Ref } from 'react';
import type * as Y from 'yjs';
import type { RenderCanvasNode } from '@/editors/canvas/hooks/canvas-render-context';
import type { CanvasView } from '@/editors/canvas/hooks/use-canvas-view';
import type { CanvasCommentTool } from '@/editors/canvas/hooks/comment-tool';
import type {
  CanvasConnection,
  CanvasEdgePatch,
  CanvasEdgeView,
  CanvasPoint,
  CanvasPointerTool,
  CanvasToolbarProps,
} from '@/editors/canvas/lib/canvas-types';

/**
 * 공통 캔버스가 밖에 주는 옵션을 묶음별로 둔다(W05 브리핑 결정 14). 각 칸의 JSDoc 끝 [ ]에 쓰는 편집기를 적는다.
 * IA · 정책 정의표 · 사용자 흐름 · 디자인 캔버스 = IA · 정책 · 흐름 · 디자인
 */

/** 레이어 트리 노드(디자인 캔버스). 위치는 parent 왼쪽 위 기준 */
export interface CanvasNodeInput extends CanvasNodeView {
  /** 부모 노드(React Flow parentId). 배열에서 부모가 자식보다 앞에 와야 한다 */
  readonly parent?: string;
  /** 자식을 자기 영역 밖에서 잘라 그린다(프레임) */
  readonly clipsChildren?: boolean;
}

/** 원본 문서와 노드 내용. 모든 편집기가 쓴다 */
export interface CanvasDocumentOptions {
  /** 원본 문서. 노드 위치는 selectCanvasNodes(또는 selectNodes)로 읽고 setCanvasRect로 쓴다 [모두] */
  doc: Y.Doc;
  /** 노드 내용. 단순 렌더 배율(LOD_ZOOM) 아래에서는 부르지 않는다 [모두] */
  renderNode: RenderCanvasNode;
  /** 문서 쓰기 트랜잭션 origin(실행 취소 L1) [모두] */
  origin?: unknown;
  /** 캔버스 밖에서 보이는 영역을 읽고 화면을 옮길 손잡이(예: 새 표 자리) [IA · 정책 · 흐름] */
  viewRef?: Ref<CanvasView>;
  /** React Flow 안에서 그릴 편집기 화면(예: 오른쪽 패널). useCanvasFocus를 쓸 수 있다 [IA · 정책] */
  children?: ReactNode;
}

/** 무엇을 노드로 그리나 */
export interface CanvasNodeOptions {
  /** 자동 배치 편집기가 계산한 노드 자리 · 크기. 주면 문서 위치 대신 쓰고 끌어 옮길 수 없다 [IA] */
  nodes?: readonly CanvasNodeView[];
  /** 그릴 노드. 기본은 위치가 있는 모든 항목(예: 고른 흐름의 노드만) [흐름 · 디자인] */
  selectNodes?: (doc: Y.Doc) => readonly CanvasNodeInput[];
  /**
   * 레이어 트리로 그린다: parent는 React Flow 부모 노드, 배열 순서 = 겹침 순서(고르기가 겹침을 바꾸지 않음),
   * clipsChildren 노드는 자식을 자른다. 포인터 모양은 기획 캔버스 규칙(C+9)을 따르지 않는다 [디자인]
   */
  layered?: boolean;
}

/** 노드 사이 연결선 */
export interface CanvasEdgeOptions {
  edges?: readonly CanvasEdgeView[];
  /** 연결점을 이었다. 선을 만들지는 편집기가 정한다 [IA · 정책 · 흐름] */
  onConnect?: (connection: CanvasConnection) => void;
  /** 끄는 동안 놓을 수 있는 연결점인지. 막힌 곳에는 놓아도 onConnect가 불리지 않는다 [IA · 정책 · 흐름] */
  isValidConnection?: (connection: CanvasConnection) => boolean;
  /** 선 이름 · 곡선 · 이름 위치를 바꿨다(POL-15). 없으면 선을 고칠 수 없다 [정책 · 흐름] */
  onEdgeChange?: (edgeId: string, patch: CanvasEdgePatch) => void;
  /** 고른 선의 끝을 다른 연결점에 놓았다 [정책 · 흐름] */
  onReconnect?: (edgeId: string, connection: CanvasConnection) => void;
  /** 고른 선을 Delete · Backspace로 지운다 [IA · 정책] */
  onDeleteEdge?: (edgeId: string) => void;
}

/** 고르기. 하나(selectedId) 또는 여러 개(selectedIds) 중 하나만 넘긴다 */
export interface CanvasSelectionOptions {
  /** 편집기가 하나 선택을 쥘 때(오른쪽 패널). 둘 다 넘기거나 둘 다 뺀다 [IA · 정책 · 디자인] */
  selectedId?: string | null;
  onSelectionChange?: (id: string | null) => void;
  /** 여러 개를 고르는 편집기(범위 선택 · Shift 더하기). 넘기면 selectedId 대신 쓴다 [흐름] */
  selectedIds?: ReadonlySet<string>;
  onSelectedIdsChange?: (ids: ReadonlySet<string>) => void;
  /** 캔버스 크기가 바뀌어(오른쪽 패널이 열림) 하나만 고른 노드 · 선이 가려지면 화면을 옮겨 보여 준다 [IA · 정책 · 흐름] */
  keepSelectionVisible?: boolean;
}

/** 끌기 도구와 빈 곳 누르기 */
export interface CanvasPointerOptions {
  /** 드래그 도구. 없으면 끌기 = 화면 이동이고 노드를 옮길 수 있다 [흐름 · 디자인(손 · 직접 처리)] */
  pointerTool?: CanvasPointerTool;
  /** 빈 곳을 눌렀다(캔버스 좌표). 끌기는 부르지 않는다 [흐름] */
  onPaneClick?: (at: CanvasPoint) => void;
  /** 댓글 도구를 편집기 도구로 쥔다. 없으면 캔버스가 쥐고 C · Esc를 받는다 [디자인] */
  commentTool?: CanvasCommentTool;
  /**
   * 팀원 마우스 포인터 · 커서챗(CM-9 · CM-10)을 켠다. 같은 문서에서 같은 값을 넘긴 사람끼리 보인다.
   * 페이지가 하나인 문서는 SINGLE_CANVAS_PAGE [IA · 정책 · 흐름 · 디자인]
   */
  pointerPage?: string;
  /** 지금 친 글자를 편집기가 이어 받는 중인지. 그러면 `/`도 커서챗이 아니라 글자다 [흐름: 바로 타자 FL-5] */
  isTyping?: () => boolean;
}

/** 캔버스 위에 떠 있는 편집기 막대 */
export interface CanvasChromeOptions {
  /** 아래 가운데 도구 모음(DS-9) [IA · 정책] */
  toolbar?: CanvasToolbarProps;
  /** 편집기가 직접 그리는 떠 있는 막대(React Flow Panel). 가장자리 여백이 도구 모음과 같다 [정책(빈 안내) · 흐름 · 디자인] */
  panels?: ReactNode;
  /** 왼쪽 아래 개수 글자(예: "표 3 · 표 관계 2 · 행 관계 1") [IA · 정책 · 흐름 · 디자인] */
  count?: ReactNode;
  /** 확대 조절 자리. 없으면 오른쪽 아래 [디자인: 왼쪽 위] */
  zoomPosition?: PanelPosition;
  /** 처음 열 때 이 노드들만 화면에 맞춘다. 없으면 전체 [디자인: 스토리보드에서 넘어온 화면] */
  initialFitIds?: readonly string[];
  /** 처음 맞춤 · `맞춤`이 위 막대 높이만큼 위 여백을 더 둔다(TOP_BAR_FIT_VIEW_OPTIONS) [디자인] */
  fitBelowTopBar?: boolean;
}

/** 기획 캔버스 공통 틀 옵션 */
export interface CanvasProps
  extends
    CanvasDocumentOptions,
    CanvasNodeOptions,
    CanvasEdgeOptions,
    CanvasSelectionOptions,
    CanvasPointerOptions,
    CanvasChromeOptions {}
