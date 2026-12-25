-- AlterTable
ALTER TABLE "users" ALTER COLUMN "google_id" DROP NOT NULL,
ALTER COLUMN "email" DROP NOT NULL,
ADD COLUMN     "username" TEXT,
ADD COLUMN     "password_hash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
