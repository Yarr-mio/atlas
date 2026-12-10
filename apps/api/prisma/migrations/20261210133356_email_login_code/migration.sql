-- CreateTable
CREATE TABLE "email_login_code" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "ip_address" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "consumed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_login_code_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "email_login_code_email_created_at_idx" ON "email_login_code"("email", "created_at" DESC);

-- CreateIndex
CREATE INDEX "email_login_code_ip_address_created_at_idx" ON "email_login_code"("ip_address", "created_at");
