import type { ArchitectureNodeKind } from '@polaris/schema';
import type { CanvasSize } from '@/editors/canvas';

export const NODE_KIND_LABEL: Readonly<Record<ArchitectureNodeKind, string>> = {
  service: '서비스',
  database: '데이터베이스',
  external: '외부 시스템',
  queue: '큐',
};

/** 재기 전에 쓰는 노드 크기(D14). 이름 · 레포 칩이 길면 옆으로 늘어난다 */
export const NODE_SIZE: CanvasSize = { width: 150, height: 44 };

export const newNodeName = (kind: ArchitectureNodeKind) =>
  `새 ${NODE_KIND_LABEL[kind]}`;
