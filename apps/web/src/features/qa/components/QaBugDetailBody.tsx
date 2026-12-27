import type { QaBugDetail } from '@polaris/schema';
import { QaBugDetailChips } from '@/features/qa/components/QaBugDetailChips';
import { QaBugDetailFields } from '@/features/qa/components/QaBugDetailFields';
import { QaBugEditAction } from '@/features/qa/components/QaBugEditAction';
import { QaBugFixCards } from '@/features/qa/components/QaBugFixCards';
import { QaBugFollowUpDocs } from '@/features/qa/components/QaBugFollowUpDocs';
import {
  QaBugReproCard,
  QaBugUrgentCard,
} from '@/features/qa/components/QaBugStateCards';
import { QaBugTimeline } from '@/features/qa/components/QaBugTimeline';
import { QaBugUrgentBadge } from '@/features/qa/components/QaBugTitle';
import {
  QA_BUG_KIND_LABEL,
  QA_BUG_KIND_TONE,
} from '@/features/qa/lib/bug-labels';
import { assetDownload } from '@/shared/asset-upload';
import { Badge } from '@/ui';

async function downloadAttachment(
  ws: string,
  projectKey: string,
  assetId: string,
) {
  const file = await assetDownload({ ws, projectKey }, assetId);
  window.open(file.url, '_blank', 'noopener,noreferrer');
}

function Attachments({
  item,
  ws,
  projectKey,
}: {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
}) {
  if (item.attachments.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-1">
      <p className="text-caption text-text-tertiary">첨부</p>
      <div className="flex flex-wrap gap-1">
        {item.attachments.map((file) => (
          <button
            key={file.id}
            type="button"
            className="rounded-full bg-surface-muted px-2 py-0.5 text-caption text-text"
            onClick={() =>
              void downloadAttachment(ws, projectKey, file.assetId)
            }
          >
            {file.fileName}
          </button>
        ))}
      </div>
    </section>
  );
}

export function QaBugDetailBody({
  item,
  ws,
  projectKey,
  projectId,
  userId,
}: {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  projectId: string;
  userId: string;
}) {
  return (
    <article className="flex min-w-0 flex-1 flex-col gap-5 overflow-auto px-10 py-6">
      <header className="flex flex-col gap-2">
        <p className="text-caption text-text-tertiary">{item.key}</p>
        <div className="flex items-center gap-2">
          <Badge tone={QA_BUG_KIND_TONE[item.kind]}>
            {QA_BUG_KIND_LABEL[item.kind]}
          </Badge>
          {item.urgent && <QaBugUrgentBadge />}
          <h1 className="min-w-0 text-h1 font-semibold break-words text-text">
            {item.title}
          </h1>
          <QaBugEditAction
            item={item}
            scope={{ ws, projectKey, projectId, bugId: item.id }}
            userId={userId}
          />
        </div>
        <QaBugDetailChips item={item} ws={ws} projectKey={projectKey} />
      </header>
      <QaBugDetailFields
        item={item}
        followUpDocs={
          <QaBugFollowUpDocs item={item} ws={ws} projectKey={projectKey} />
        }
      />
      <Attachments item={item} ws={ws} projectKey={projectKey} />
      <QaBugReproCard item={item} />
      <QaBugUrgentCard item={item} />
      <QaBugFixCards item={item} />
      <QaBugTimeline items={item.activities} />
    </article>
  );
}
