-- CreateEnum
CREATE TYPE "oauth_client_kind" AS ENUM ('cimd', 'dcr', 'static');

-- AlterTable
ALTER TABLE "agent_grant"
    ADD COLUMN "refresh_family_id" UUID,
    ADD COLUMN "refresh_expires_at" TIMESTAMPTZ,
    ADD COLUMN "refresh_consumed_at" TIMESTAMPTZ,
    ADD COLUMN "resource" TEXT;

-- CreateIndex
CREATE INDEX "agent_grant_workspace_id_refresh_family_id_idx" ON "agent_grant"("workspace_id", "refresh_family_id");

-- CreateTable
CREATE TABLE "oauth_client" (
    "id" UUID NOT NULL,
    "client_id" TEXT NOT NULL,
    "kind" "oauth_client_kind" NOT NULL,
    "client_name" TEXT NOT NULL,
    "client_uri" TEXT,
    "logo_uri" TEXT,
    "redirect_uris" TEXT[],
    "metadata_json" JSONB NOT NULL DEFAULT '{}',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "oauth_client_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "oauth_client_client_id_key" ON "oauth_client"("client_id");

-- CreateTable
CREATE TABLE "oauth_auth_code" (
    "id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "client_name" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "scopes" TEXT[],
    "code_challenge" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "redirect_uri" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "consumed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oauth_auth_code_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "oauth_auth_code_code_hash_key" ON "oauth_auth_code"("code_hash");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_auth_code_workspace_id_id_key" ON "oauth_auth_code"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "oauth_auth_code_workspace_id_user_id_idx" ON "oauth_auth_code"("workspace_id", "user_id");

-- CreateIndex
CREATE INDEX "oauth_auth_code_expires_at_idx" ON "oauth_auth_code"("expires_at");

-- AddForeignKey
ALTER TABLE "oauth_auth_code" ADD CONSTRAINT "oauth_auth_code_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oauth_auth_code" ADD CONSTRAINT "oauth_auth_code_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;
