import {
  featuresOf,
  type ScreenNodeView,
  type ScreenSpecView,
} from '@polaris/doc-model';
import { ChevronRight, Plus } from 'lucide-react';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions';
import {
  SpecEmpty,
  SpecGroup,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import { descriptionLabel } from '@/editors/design-canvas/panel/linked-spec/lib/spec-targets';
import { UNNAMED_FEATURE } from '@/editors/design-canvas/panel/linked-spec/lib/spec-labels';
import { Button } from '@/ui';

interface TraceProps {
  node: ScreenNodeView;
  spec: ScreenSpecView;
}

/** 이 대상의 기능 명세가 이어진 설명 줄("기능 → 설명") */
function useDescriptionTraces({ node, spec }: TraceProps): string[] {
  const { descriptions } = useDescriptionsContext();
  const byId = new Map(descriptions.map((each) => [each.id, each]));
  return featuresOf(spec, node.id).flatMap((feature) =>
    feature.targets.flatMap((target) => {
      const description = byId.get(target);
      return description
        ? [
            `${feature.name || UNNAMED_FEATURE} → ${descriptionLabel(description)}`,
          ]
        : [];
    }),
  );
}

/** 설명 연결 · 흐름 단계(SP-1, 접힘). 흐름 단계 연결은 문서 간 연결(W08) 전이라 비어 있다 */
export function TraceSection(props: TraceProps) {
  const traces = useDescriptionTraces(props);
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-1 text-body-sm font-semibold text-text [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-3.5 text-icon transition-transform group-open:rotate-90"
        />
        설명 연결 · 흐름 단계
      </summary>
      <div className="flex flex-col gap-2 pt-2 pl-4">
        <SpecGroup title="설명 연결" count={String(traces.length)}>
          {traces.length > 0 ? (
            <ul className="flex flex-col gap-0.5 text-body-sm text-text">
              {traces.map((trace) => (
                <li key={trace} className="truncate">
                  {trace}
                </li>
              ))}
            </ul>
          ) : (
            <SpecEmpty>기능 명세에 연결된 설명이 없습니다.</SpecEmpty>
          )}
        </SpecGroup>
        <SpecGroup title="흐름 단계">
          <SpecEmpty>연결된 흐름 단계가 없습니다.</SpecEmpty>
        </SpecGroup>
      </div>
    </details>
  );
}

/** 공통 정책 목록 · `정책 추가`(SP-6 · SP+1) 자리. W08이 정책 정의표 행 참조로 채운다 */
export function PolicySection() {
  return (
    <SpecGroup title="공통 정책">
      <SpecEmpty>적용된 공통 정책이 없습니다.</SpecEmpty>
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<Plus />}
        disabled
        className="self-start"
      >
        정책 추가
      </Button>
    </SpecGroup>
  );
}
