-- The catalog is per user. Rows from before have no owner (user_id NULL) and are no longer shown to anyone.
ALTER TABLE "sentences" ADD COLUMN "user_id" INTEGER;

DROP INDEX "sentences_sentence_key";
DROP INDEX "sentences_position_idx";

CREATE UNIQUE INDEX "sentences_user_id_sentence_key" ON "sentences"("user_id", "sentence");
CREATE INDEX "sentences_user_id_position_idx" ON "sentences"("user_id", "position");

ALTER TABLE "sentences" ADD CONSTRAINT "sentences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
