import type { PolicyUseView } from '@polaris/doc-model';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { AddPolicyForm } from '@/editors/design-canvas/panel/linked-spec/components/AddPolicyForm';
import { PolicyUseItem } from '@/editors/design-canvas/panel/linked-spec/components/PolicyUseItem';
import {
  SpecEmpty,
  SpecGroup,
} from '@/editors/design-canvas/panel/linked-spec/components/SpecGroup';
import { usePolicySource } from '@/editors/design-canvas/panel/linked-spec/hooks/policy-source-context';
import { Button } from '@/ui';

export interface PolicyUsesProps {
  /** 화면 · 요소 · 기능 명세 */
  owner: string;
  uses: readonly PolicyUseView[];
  title: string;
}

/**
 * 공통 정책 목록 · `정책 추가`(SP-1 · SP-6). 원본은 정책 정의표의 행이라 내용은 그 행에서 읽는다.
 * 정책 정의표에 연결하지 않았으면(문서 화면 밖) 내용 대신 안내 한 줄이 보이고 `정책 추가`는 꺼진다
 */
export function PolicyUses({ owner, uses, title }: PolicyUsesProps) {
  const source = usePolicySource();
  const [adding, setAdding] = useState(false);
  return (
    <SpecGroup title={title} count={String(uses.length)}>
      {uses.length === 0 && <SpecEmpty>적용된 공통 정책이 없습니다.</SpecEmpty>}
      {uses.length > 0 && !source && (
        <SpecEmpty>
          정책 정의표를 열지 않아 공통 정책 내용을 볼 수 없습니다.
        </SpecEmpty>
      )}
      {uses.length > 0 && source && (
        <ul aria-label={`${title} 목록`} className="flex flex-col gap-1">
          {uses.map((use) => (
            <PolicyUseItem key={use.id} use={use} source={source} />
          ))}
        </ul>
      )}
      {adding && source ? (
        <AddPolicyForm
          owner={owner}
          source={source}
          uses={uses}
          onDone={() => setAdding(false)}
        />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Plus />}
          disabled={!source?.synced}
          className="self-start"
          onClick={() => setAdding(true)}
        >
          정책 추가
        </Button>
      )}
    </SpecGroup>
  );
}
