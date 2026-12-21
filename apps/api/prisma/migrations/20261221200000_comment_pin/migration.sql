-- AlterTable
ALTER TABLE "comment_thread" ADD COLUMN     "item_key" UUID,
ADD COLUMN     "pin_x" DOUBLE PRECISION,
ADD COLUMN     "pin_y" DOUBLE PRECISION;


-- 손으로 추가 (R-8): 핀은 요소 · x · y가 함께 있고 상대 위치는 0 ~ 1
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_pin_check" CHECK (
    num_nonnulls("item_key", "pin_x", "pin_y") IN (0, 3)
    AND ("pin_x" IS NULL OR "pin_x" BETWEEN 0 AND 1)
    AND ("pin_y" IS NULL OR "pin_y" BETWEEN 0 AND 1)
);
