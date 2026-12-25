-- user_saved_words was never written to (no auth yet), and user_id changes from text to a foreign key, so any stray rows cannot be kept.
DELETE FROM "user_saved_words";

-- AlterTable
ALTER TABLE "user_saved_words" DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL;

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "google_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "picture" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_word_edits" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "word_id" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_word_edits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_history" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "sentence" TEXT NOT NULL,
    "sentence_key" TEXT NOT NULL,
    "translation" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_google_id_key" ON "users"("google_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_word_edits_user_id_word_id_key" ON "user_word_edits"("user_id", "word_id");

-- CreateIndex
CREATE INDEX "user_history_user_id_created_at_idx" ON "user_history"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_history_user_id_sentence_key_key" ON "user_history"("user_id", "sentence_key");

-- CreateIndex
CREATE INDEX "user_saved_words_user_id_next_review_at_idx" ON "user_saved_words"("user_id", "next_review_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_saved_words_user_id_word_id_key" ON "user_saved_words"("user_id", "word_id");

-- AddForeignKey
ALTER TABLE "user_saved_words" ADD CONSTRAINT "user_saved_words_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_word_edits" ADD CONSTRAINT "user_word_edits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_word_edits" ADD CONSTRAINT "user_word_edits_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_history" ADD CONSTRAINT "user_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

