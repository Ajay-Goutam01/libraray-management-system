-- Preserve the previous opaque refresh-token hash to detect token reuse.
ALTER TABLE "Session" ADD COLUMN IF NOT EXISTS "previousTokenHash" TEXT;
ALTER TABLE "Session" ADD COLUMN IF NOT EXISTS "rotatedAt" TIMESTAMP(3);
