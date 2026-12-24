import type { LinkTarget } from '@polaris/schema';
import { PLANNING_KIND_LABEL } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { SquareArrowOutUpRight, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { targetKey, targetName } from '@/editors/links';
import {
  linkedFrom,
  LinkPicker,
  liveCount,
  type Picking,
  useContractSources,
} from '@/editors/links/panel';
import { PanelRow } from '@/features/dev-docs/properties/components/PanelRow';
import {
  type PlanningLinkTarget,
  usePlanningLinks,
} from '@/features/dev-docs/properties/hooks/use-planning-links';
import { errorMessage } from '@/shared/api-client';
import { IconButton, LoadFailed, Skeleton } from '@/ui';

const NONE = '없음';
const DELETED = '대상 삭제됨';
const LOAD_FAILED = '기획 연결을 불러오지 못했습니다.';
const LINK_FAILED = '기획 연결을 바꾸지 못했습니다';
/** 개발 문서를 다는 기획 항목(CD-3): FR · 화면 */
const CHOICES = ['requirement', 'screen'] as const;

/** `PRD FR-01 · 공고 저장` */
const nameOf = (item: LinkTarget) =>
  `${PLANNING_KIND_LABEL[item.documentKind]} ${targetName(item)}`;

function PlanningName({
  target: { ws, projectKey },
  item,
}: {
  target: PlanningLinkTarget;
  item: LinkTarget;
}) {
  if (item.deleted) {
    return (
      <span className="flex min-w-0 flex-1 flex-col text-text-tertiary">
        {DELETED}
        <span className="text-caption">{nameOf(item)}</span>
      </span>
    );
  }
  return (
    <Link
      to="/w/$ws/p/$projectKey/planning/$kind"
      params={{ ws, projectKey, kind: item.documentKind }}
      search={{ anchor: item.itemKey }}
      className="flex min-w-0 flex-1 items-center gap-1 text-text-accent hover:underline"
    >
      <span className="min-w-0 break-words">{nameOf(item)}</span>
      <SquareArrowOutUpRight aria-hidden className="size-3.5 shrink-0" />
    </Link>
  );
}

/**
 * `기획` 줄의 값: 받기 전이면 자리만, 받은 목록이 비었을 때만 "없음". API 명세 · ERD는 엔드포인트 · 테이블에 이어진
 * 것까지 센 개수를 먼저 보인다(D12 · D13)
 */
function PlanningNames({
  target,
  items,
  sources,
  onUnlink,
}: {
  target: PlanningLinkTarget;
  items: readonly LinkTarget[] | undefined;
  /** 엔드포인트 · 테이블에 이어진 기획 항목 */
  sources: readonly LinkTarget[] | undefined;
  onUnlink: (item: LinkTarget) => void;
}) {
  if (!items || !sources) {
    return <Skeleton className="h-5 w-24" />;
  }
  const count = sources.length === 0 ? 0 : liveCount([...items, ...sources]);
  if (items.length === 0 && count === 0) {
    return <span className="text-text-tertiary">{NONE}</span>;
  }
  return (
    <>
      {count > 0 && <p className="text-body-sm">{linkedFrom(count)}</p>}
      {items.length > 0 && (
        <ul aria-label="연결된 기획 항목" className="flex flex-col">
          {items.map((item) => (
            <li
              key={targetKey(item.documentId, item.itemKey)}
              className="flex items-center gap-1"
            >
              <PlanningName target={target} item={item} />
              <IconButton
                label={`${nameOf(item)} 연결 해제`}
                icon={<X aria-hidden />}
                variant="ghost"
                size="sm"
                onClick={() => onUnlink(item)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** 연결 묶음 `기획` 줄과 `＋ 연결 추가`(D01 · CD-3): 이 문서를 가리키는 FR · 화면. 누르면 그 항목으로 간다 */
export function PlanningLinks(target: PlanningLinkTarget) {
  const [picking, setPicking] = useState<Picking>(null);
  const { linkProject, items, failed, reload, error, link, unlink } =
    usePlanningLinks(target);
  const contracts = useContractSources();
  const sources = useMemo(
    () => contracts.sources && [...contracts.sources.values()].flat(),
    [contracts.sources],
  );
  return (
    <>
      <PanelRow label="기획">
        {failed || contracts.failed ? (
          <LoadFailed
            message={LOAD_FAILED}
            onRetry={failed ? reload : contracts.reload}
          />
        ) : (
          <PlanningNames
            target={target}
            items={items}
            sources={sources}
            onUnlink={unlink}
          />
        )}
      </PanelRow>
      {error && (
        <p role="alert" className="text-caption text-text-danger">
          {errorMessage(error, LINK_FAILED)}
        </p>
      )}
      <LinkPicker
        project={linkProject}
        picking={picking}
        onPicking={setPicking}
        addTitle="연결 추가"
        choices={CHOICES}
        hidden={
          new Set(
            items?.map((item) => targetKey(item.documentId, item.itemKey)),
          )
        }
        onPick={link}
      />
    </>
  );
}
