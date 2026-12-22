-- 이름 변경 뒤 링크 수정이 실패하면 고칠 옛 파일명을 남긴다(W13-fix1, D-5 복구)
ALTER TABLE "dev_doc" ADD COLUMN "pending_link_names" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
