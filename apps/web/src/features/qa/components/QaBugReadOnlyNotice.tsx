import { Link } from '@tanstack/react-router';

const NOTICE = '장애 종류는 보기만 할 수 있습니다. 새 장애는';

/** 장애 종류 리포트의 보기 전용 안내, 장애 리포트 메뉴로 이동 */
export function QaBugReadOnlyNotice({
  ws,
  projectKey,
}: {
  ws: string;
  projectKey: string;
}) {
  return (
    <p className="border-t border-border-subtle px-5 py-4 text-body-sm text-text-secondary">
      {NOTICE}{' '}
      <Link
        to="/w/$ws/p/$projectKey/qa/incidents"
        params={{ ws, projectKey }}
        className="text-text-accent"
      >
        장애 리포트
      </Link>
      에서 작성해 주세요.
    </p>
  );
}
