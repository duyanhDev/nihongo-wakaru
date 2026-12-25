-- AlterTable
ALTER TABLE "sentences" ADD COLUMN     "position" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "sentences_position_idx" ON "sentences"("position");


-- Keep today's order (newest first) as the starting order.
UPDATE "sentences" SET "position" = -"id" * 1000;
