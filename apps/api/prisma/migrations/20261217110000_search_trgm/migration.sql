-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateIndex
CREATE INDEX "anchor_label_idx" ON "anchor" USING GIN ("label" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "anchor_code_idx" ON "anchor" USING GIN ("code" gin_trgm_ops);

