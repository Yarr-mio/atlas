import { QaBugLinkKind, type QaBugDetail } from '@polaris/schema';
import { Link } from '@tanstack/react-router';

/** 장애 후속 절차에 연결된 개발 문서, 보기와 이동 전용 */
export function QaBugFollowUpDocs({
  item,
  ws,
  projectKey,
}: {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
}) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      {item.links.map(
        (link) =>
          link.kind === QaBugLinkKind.enum.dev_doc && (
            <Link
              key={link.id}
              to="/w/$ws/p/$projectKey/docs/$devDocId"
              params={{ ws, projectKey, devDocId: link.devDocId }}
              className="max-w-full truncate text-body-sm text-text-accent"
            >
              {link.label}
            </Link>
          ),
      )}
    </div>
  );
}
