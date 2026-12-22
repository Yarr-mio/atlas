-- AlterEnum
ALTER TYPE "issue_link_external_kind" ADD VALUE 'github_issue';

-- CreateIndex
CREATE UNIQUE INDEX "issue_link_issue_id_dev_doc_id_key" ON "issue_link"("issue_id", "dev_doc_id") WHERE (dev_doc_id IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "issue_link_issue_id_anchor_id_key" ON "issue_link"("issue_id", "anchor_id") WHERE (anchor_id IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "issue_link_issue_id_external_kind_url_key" ON "issue_link"("issue_id", "external_kind", "url") WHERE (external_kind IS NOT NULL);
