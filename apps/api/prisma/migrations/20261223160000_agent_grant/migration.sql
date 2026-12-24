-- CreateEnum
CREATE TYPE "agent_grant_type" AS ENUM ('pat', 'oauth');

-- CreateTable
CREATE TABLE "agent_grant" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "grant_type" "agent_grant_type" NOT NULL DEFAULT 'pat',
    "name" TEXT NOT NULL,
    "client_name" TEXT,
    "client_id" TEXT,
    "token_hash" TEXT NOT NULL,
    "refresh_hash" TEXT,
    "scopes" TEXT[],
    "project_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "last_used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_grant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agent_grant_token_hash_key" ON "agent_grant"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "agent_grant_refresh_hash_key" ON "agent_grant"("refresh_hash");

-- CreateIndex
CREATE INDEX "agent_grant_workspace_id_user_id_idx" ON "agent_grant"("workspace_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "agent_grant_workspace_id_id_key" ON "agent_grant"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "document_change_actor_via_grant_id_idx" ON "document_change_actor"("via_grant_id");

-- AddForeignKey
ALTER TABLE "document_change_actor" ADD CONSTRAINT "document_change_actor_workspace_id_via_grant_id_fkey" FOREIGN KEY ("workspace_id", "via_grant_id") REFERENCES "agent_grant"("workspace_id", "id") ON DELETE SET NULL ("via_grant_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_grant" ADD CONSTRAINT "agent_grant_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_grant" ADD CONSTRAINT "agent_grant_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "document_change_actor" ADD COLUMN "via_client_name" TEXT;

