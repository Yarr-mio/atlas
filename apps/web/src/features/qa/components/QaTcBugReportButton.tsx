import { TriangleAlert } from 'lucide-react';
import { Button } from '@/ui';

const BUG_REPORT = '버그 리포트 쓰기';

function bugsPath(ws: string, projectKey: string): string {
  return `/w/${ws}/p/${projectKey}/qa/bugs`;
}

/** 실패 행의 버그 리포트 자리로 이동 */
export function QaTcBugReportButton({
  ws,
  projectKey,
}: {
  ws: string;
  projectKey: string;
}) {
  return (
    <div className="px-4 pt-2 pb-4">
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        leadingIcon={<TriangleAlert aria-hidden />}
        onClick={() => {
          window.location.assign(bugsPath(ws, projectKey));
        }}
      >
        {BUG_REPORT}
      </Button>
    </div>
  );
}
