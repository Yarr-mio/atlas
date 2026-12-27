-- CreateEnum
CREATE TYPE "github_connect_step" AS ENUM ('authorize', 'install', 'verify');

-- CreateEnum
CREATE TYPE "github_pull_request_state" AS ENUM ('open', 'draft', 'merged', 'closed');

-- AlterTable
ALTER TABLE "project_repository" ADD COLUMN     "github_repository_id" BIGINT;

-- AlterTable
ALTER TABLE "dev_doc_external_link" DROP COLUMN "state",
DROP COLUMN "synced_at";

-- CreateTable
CREATE TABLE "github_connect_request" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "repository_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "state_hash" TEXT NOT NULL,
    "step" "github_connect_step" NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "github_connect_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "github_delivery" (
    "workspace_id" UUID NOT NULL,
    "delivery_id" UUID NOT NULL,
    "received_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "github_delivery_pkey" PRIMARY KEY ("workspace_id","delivery_id")
);

-- CreateTable
CREATE TABLE "github_pull_request" (
    "workspace_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "repository" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "state" "github_pull_request_state" NOT NULL,
    "head_ref" TEXT,
    "github_updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "github_pull_request_pkey" PRIMARY KEY ("workspace_id","url")
);

-- CreateIndex
CREATE UNIQUE INDEX "github_connect_request_state_hash_key" ON "github_connect_request"("state_hash");

-- CreateIndex
CREATE INDEX "github_connect_request_session_id_idx" ON "github_connect_request"("session_id");

-- CreateIndex
CREATE INDEX "github_delivery_workspace_id_received_at_idx" ON "github_delivery"("workspace_id", "received_at");

-- CreateIndex
CREATE INDEX "github_pull_request_workspace_id_repository_idx" ON "github_pull_request"("workspace_id", "repository");

-- CreateIndex
CREATE INDEX "project_repository_installation_id_idx" ON "project_repository"("installation_id");

-- AddForeignKey
ALTER TABLE "github_connect_request" ADD CONSTRAINT "github_connect_request_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "github_connect_request" ADD CONSTRAINT "github_connect_request_workspace_id_repository_id_fkey" FOREIGN KEY ("workspace_id", "repository_id") REFERENCES "project_repository"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "github_connect_request" ADD CONSTRAINT "github_connect_request_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "github_delivery" ADD CONSTRAINT "github_delivery_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "github_pull_request" ADD CONSTRAINT "github_pull_request_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 손으로 추가 (R-8): GitHub App으로 이은 레포만 설치 id · 레포 id를 갖는다
ALTER TABLE "project_repository" ADD CONSTRAINT "project_repository_github_app_check" CHECK (
    ("source" = 'github_app') = ("installation_id" IS NOT NULL)
    AND ("source" = 'github_app') = ("github_repository_id" IS NOT NULL)
);
