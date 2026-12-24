-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "words" (
    "id" SERIAL NOT NULL,
    "surface" TEXT NOT NULL,
    "dictionary_form" TEXT NOT NULL,
    "kanji" TEXT,
    "kana" TEXT NOT NULL,
    "romaji" TEXT NOT NULL,
    "meaning_vi" TEXT NOT NULL,
    "part_of_speech" TEXT NOT NULL,
    "grammar_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "words_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_saved_words" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "word_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "ease_factor" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "interval_days" INTEGER NOT NULL DEFAULT 0,
    "review_count" INTEGER NOT NULL DEFAULT 0,
    "last_reviewed_at" TIMESTAMP(3),
    "next_review_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_saved_words_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "words_surface_dictionary_form_key" ON "words"("surface", "dictionary_form");

-- CreateIndex
CREATE INDEX "user_saved_words_user_id_next_review_at_idx" ON "user_saved_words"("user_id", "next_review_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_saved_words_user_id_word_id_key" ON "user_saved_words"("user_id", "word_id");

-- AddForeignKey
ALTER TABLE "user_saved_words" ADD CONSTRAINT "user_saved_words_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

