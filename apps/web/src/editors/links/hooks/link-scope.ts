import type { LinkTarget } from '@polaris/schema';
import { createContext, useContext } from 'react';
import { useLinkSource } from '@/editors/links/hooks/link-source';

/** 따라갈 곳: 기획 문서 종류 · 항목, 또는 개발 문서(heading은 그 안의 항목 이름 `POST /saves`) */
export type LinkDestination =
  | Pick<LinkTarget, 'documentKind' | 'itemKey'>
  | { devDocId: string; heading?: string };

/** 연결 대상을 찾는 프로젝트 */
export interface LinkProject {
  ws: string;
  projectKey: string;
  /** SSE projection 무효화 키(wsKeys.links). 받기 전이면 null */
  projectId: string | null;
}

/** 연결 패널이 놓인 문서 · 프로젝트와 연결을 따라가는 길(TR-2). 문서 화면(features)이 내려 준다 */
export interface LinkScope extends LinkProject {
  /** 패널이 놓인 문서. 같은 문서 항목으로 가는 연결의 대상 문서다 */
  documentId: string;
  /** 대상 항목을 여는 주소(새 탭 열기용) */
  hrefOf: (destination: LinkDestination) => string;
  /** 대상 문서로 가서 그 항목을 고른다. 보던 항목(from)이 있으면 뒤로 왔을 때 그 항목을 다시 연다 */
  open: (destination: LinkDestination, from: string | null) => void;
  /** 항목의 패널이 닫혔다. 지금 방문 기록이 이 항목을 다시 열게 되어 있으면 그만두게 한다 */
  forget?: (itemId: string) => void;
  /** 보기만 하는 화면이면 연결 · 개발 담당을 고칠 수 없다 */
  readOnly?: boolean;
}

const LinkScopeContext = createContext<LinkScope | null>(null);

export const LinkScopeProvider = LinkScopeContext.Provider;

/** 문서 화면 밖(단독 편집기 테스트 등)이면 null. 패널은 그때 그리지 않는다 */
export function useLinkScope(): LinkScope | null {
  return useContext(LinkScopeContext);
}

/** 대상 항목으로 가는 동작(`화면 열기` 같은 버튼용). 문서 화면 밖이면 null(버튼을 끈다) */
export function useFollow(): ((destination: LinkDestination) => void) | null {
  const open = useLinkScope()?.open;
  const source = useLinkSource();
  return open ? (destination) => open(destination, source) : null;
}
