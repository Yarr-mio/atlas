import type { IssueClaim } from '@polaris/schema';
import { useState } from 'react';
import { HandoffDialog } from '@/features/issues/progress/components/HandoffDialog';
import { activeClaim, claimLabel } from '@/features/issues/progress/lib/claim';
import type { IssueTarget } from '@/features/issues/lib/links';
import { Button } from '@/ui';

export interface ClaimBarProps {
  target: IssueTarget;
  claim: IssueClaim | null;
}

/** 이슈 머리의 점유 줄(E04): 누가 작업 중인지와 `인계…`(인계 창 E05) */
export function ClaimBar({ target, claim }: ClaimBarProps) {
  const [handoffOpen, setHandoffOpen] = useState(false);
  const working = activeClaim(claim, new Date());
  return (
    <div className="flex items-center gap-2 text-body-sm text-text-secondary">
      {working && <span>{claimLabel(working)}</span>}
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setHandoffOpen(true)}
      >
        인계…
      </Button>
      {handoffOpen && (
        <HandoffDialog
          target={target}
          open
          onClose={() => setHandoffOpen(false)}
        />
      )}
    </div>
  );
}
