-- AlterTable
ALTER TABLE "comment_thread" ADD COLUMN     "rel_end" BYTEA;

-- 손으로 추가 (R-8): 글 범위 대화(W11-07)는 시작(rel_position)과 끝(rel_end)이 함께 있다
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_text_range_check" CHECK (
    "rel_end" IS NULL OR "rel_position" IS NOT NULL
);
