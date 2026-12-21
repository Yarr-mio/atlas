import { CommentSegmentType, commentSegments } from '@polaris/schema';

/** 댓글 글: 멘션은 `@이름`으로 강조한다 */
export function CommentBody({ body }: { body: string }) {
  return (
    <p className="text-body-sm break-words whitespace-pre-wrap text-text">
      {commentSegments(body).map((segment, index) =>
        segment.type === CommentSegmentType.Text ? (
          segment.text
        ) : (
          <span
            // 같은 사람을 여러 번 멘션할 수 있어 순서로 구분한다
            key={`${segment.userId}-${index}`}
            className="font-medium text-text-accent"
          >
            @{segment.name}
          </span>
        ),
      )}
    </p>
  );
}
