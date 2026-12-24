import type { LinkTarget } from '@polaris/schema';
import { PLANNING_KIND_LABEL } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { SquareArrowOutUpRight, X } from 'lucide-react';
import { useState } from 'react';
import { targetKey, targetName } from '@/editors/links';
import {
  linkedFrom,
  LinkPicker,
  liveCount,
  type Picking,
  SourcesFailed,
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

/** 문서에 바로 이은 기획 항목과 연결 해제 */
function DirectLinks({
  target,
  items,
  onUnlink,
}: {
  target: PlanningLinkTarget;
  items: readonly LinkTarget[];
  onUnlink: (item: LinkTarget) => void;
}) {
  return (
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
  );
}

/**
 * API 명세 · ERD는 엔드포인트 · 테이블에 이어진 것까지 센 개수를 보인다(D12 · D13). 그쪽 연결만 읽지 못하면 이
 * 자리에만 실패를 보인다. 바로 이은 것(items)까지 하나도 없을 때만 "없음"
 */
function LinkCount({ items }: { items: readonly LinkTarget[] }) {
  const { sources, failed } = useContractSources();
  if (failed) {
    return <SourcesFailed />;
  }
  if (!sources) {
    return <Skeleton className="h-5 w-24" />;
  }
  const linked = [...sources.values()].flat();
  const count = linked.length === 0 ? 0 : liveCount([...items, ...linked]);
  if (count > 0) {
    return <p className="text-body-sm">{linkedFrom(count)}</p>;
  }
  return items.length > 0 ? null : (
    <span className="text-text-tertiary">{NONE}</span>
  );
}

/** 연결 묶음 `기획` 줄과 `＋ 연결 추가`(D01 · CD-3): 이 문서를 가리키는 FR · 화면. 누르면 그 항목으로 간다 */
export function PlanningLinks(target: PlanningLinkTarget) {
  const [picking, setPicking] = useState<Picking>(null);
  const { linkProject, items, failed, reload, error, link, unlink } =
    usePlanningLinks(target);
  return (
    <>
      <PanelRow label="기획">
        {failed && <LoadFailed message={LOAD_FAILED} onRetry={reload} />}
        {!failed && !items && <Skeleton className="h-5 w-24" />}
        {!failed && items && (
          <>
            <LinkCount items={items} />
            {items.length > 0 && (
              <DirectLinks target={target} items={items} onUnlink={unlink} />
            )}
          </>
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
