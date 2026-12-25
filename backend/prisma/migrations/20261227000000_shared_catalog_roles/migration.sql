-- DropForeignKey
ALTER TABLE "user_word_edits" DROP CONSTRAINT "user_word_edits_user_id_fkey";

-- DropForeignKey
ALTER TABLE "user_word_edits" DROP CONSTRAINT "user_word_edits_word_id_fkey";

-- DropForeignKey
ALTER TABLE "user_history" DROP CONSTRAINT "user_history_user_id_fkey";

-- AlterTable
ALTER TABLE "words" ADD COLUMN     "data" JSONB;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "role" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "sentences" ADD COLUMN     "result" JSONB;

-- DropTable
DROP TABLE "user_word_edits";

-- DropTable
DROP TABLE "user_history";

