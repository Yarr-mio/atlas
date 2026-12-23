import type { ArchitectureNodeKind } from '@polaris/schema';
import { Cloud, Database, Layers, type LucideIcon, Server } from 'lucide-react';

/** 종류 아이콘: 도구 모음과 노드가 같이 쓴다 */
export const NODE_KIND_ICON: Readonly<
  Record<ArchitectureNodeKind, LucideIcon>
> = {
  service: Server,
  database: Database,
  external: Cloud,
  queue: Layers,
};
