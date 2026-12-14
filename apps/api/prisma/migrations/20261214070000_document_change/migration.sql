-- CreateTable
CREATE TABLE "document_change" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "summary" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_change_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_change_actor" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "change_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "via_grant_id" UUID,

    CONSTRAINT "document_change_actor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "document_change_document_id_created_at_idx" ON "document_change"("document_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "document_change_workspace_id_id_key" ON "document_change"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "document_change_actor_change_id_idx" ON "document_change_actor"("change_id");

-- CreateIndex
CREATE INDEX "document_change_actor_user_id_idx" ON "document_change_actor"("user_id");

-- AddForeignKey
ALTER TABLE "document_change" ADD CONSTRAINT "document_change_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_change" ADD CONSTRAINT "document_change_workspace_id_document_id_fkey" FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_change_actor" ADD CONSTRAINT "document_change_actor_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_change_actor" ADD CONSTRAINT "document_change_actor_workspace_id_change_id_fkey" FOREIGN KEY ("workspace_id", "change_id") REFERENCES "document_change"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_change_actor" ADD CONSTRAINT "document_change_actor_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

